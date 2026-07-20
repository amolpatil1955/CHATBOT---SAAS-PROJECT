import { noopLogger } from '@chatbot-pro/shared/logger';
import { clamp } from '@chatbot-pro/shared/utils';

import type { EnqueueOptions, JobContext, JobHandler, JobQueueOptions, JobRecord } from './types';
import type { Logger } from '@chatbot-pro/shared/logger';

type JobListener = (record: JobRecord) => void;

/**
 * In-process job queue with bounded concurrency, exponential-backoff retries,
 * and live progress. Handlers are registered by name; payloads are enqueued and
 * drained by a worker pool. State is kept in memory (cached on globalThis by
 * consumers) — swap for a durable broker without changing handler code.
 */
export class JobQueue {
  private readonly handlers = new Map<string, JobHandler<unknown>>();
  private readonly records = new Map<string, JobRecord>();
  private readonly payloads = new Map<string, unknown>();
  private readonly pending: string[] = [];
  private readonly listeners = new Set<JobListener>();
  private readonly abort = new AbortController();

  private readonly concurrency: number;
  private readonly defaultMaxAttempts: number;
  private readonly backoffBaseMs: number;
  private readonly logger: Logger;

  private running = 0;
  private counter = 0;

  constructor(options: JobQueueOptions = {}) {
    this.concurrency = Math.max(1, options.concurrency ?? 4);
    this.defaultMaxAttempts = Math.max(1, options.maxAttempts ?? 3);
    this.backoffBaseMs = Math.max(0, options.backoffBaseMs ?? 1000);
    this.logger = (options.logger ?? noopLogger).child({ component: 'jobs' });
  }

  /** Register the handler that runs jobs of a given `name`. */
  register<P>(name: string, handler: JobHandler<P>): void {
    this.handlers.set(name, handler as unknown as JobHandler<unknown>);
  }

  /** Enqueue a job; returns its id. Runs once a worker slot is free. */
  enqueue<P>(name: string, payload: P, options: EnqueueOptions = {}): string {
    this.counter += 1;
    const id = `${name}-${this.counter}`;
    const record: JobRecord = {
      id,
      name,
      state: 'queued',
      attempt: 0,
      maxAttempts: Math.max(1, options.maxAttempts ?? this.defaultMaxAttempts),
      progress: 0,
      message: null,
      error: null,
      enqueuedAt: Date.now(),
      startedAt: null,
      finishedAt: null,
    };
    this.records.set(id, record);
    this.payloads.set(id, payload);
    this.notify(record);

    const delay = options.delayMs ?? 0;
    if (delay > 0) setTimeout(() => this.markReady(id), delay);
    else this.markReady(id);
    return id;
  }

  get(jobId: string): JobRecord | undefined {
    const record = this.records.get(jobId);
    return record ? { ...record } : undefined;
  }

  /** Subscribe to every job state/progress change. Returns an unsubscribe fn. */
  onJob(listener: JobListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Drop finished job records older than `maxAgeMs` to bound memory. */
  prune(maxAgeMs = 3_600_000): void {
    const now = Date.now();
    for (const [id, record] of this.records) {
      const done = record.state === 'completed' || record.state === 'failed';
      if (done && record.finishedAt !== null && now - record.finishedAt > maxAgeMs) {
        this.records.delete(id);
        this.payloads.delete(id);
      }
    }
  }

  private markReady(id: string): void {
    if (!this.records.has(id)) return;
    this.pending.push(id);
    this.pump();
  }

  private pump(): void {
    while (this.running < this.concurrency && this.pending.length > 0) {
      const id = this.pending.shift();
      if (id) void this.run(id);
    }
  }

  private async run(id: string): Promise<void> {
    const record = this.records.get(id);
    if (!record) return;
    const handler = this.handlers.get(record.name);
    if (!handler) {
      this.finish(record, 'failed', `No handler registered for job "${record.name}"`);
      return;
    }

    this.running += 1;
    record.attempt += 1;
    record.state = 'running';
    record.startedAt = record.startedAt ?? Date.now();
    record.progress = 0;
    this.notify(record);

    const context: JobContext = {
      jobId: id,
      attempt: record.attempt,
      signal: this.abort.signal,
      logger: this.logger.child({ jobId: id, job: record.name }),
      reportProgress: (progress, message) => {
        record.progress = clamp(progress, 0, 1);
        if (message !== undefined) record.message = message;
        record.state = 'running';
        this.notify(record);
      },
    };

    try {
      await handler(this.payloads.get(id), context);
      record.progress = 1;
      this.finish(record, 'completed', null);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (record.attempt < record.maxAttempts) {
        record.state = 'queued';
        record.error = message;
        this.notify(record);
        const backoff = this.backoffBaseMs * 2 ** (record.attempt - 1);
        this.logger.warn('Job failed — scheduling retry', {
          jobId: id,
          attempt: record.attempt,
          backoffMs: backoff,
          error: message,
        });
        setTimeout(() => this.markReady(id), backoff);
      } else {
        this.finish(record, 'failed', message);
      }
    } finally {
      this.running -= 1;
      this.pump();
    }
  }

  private finish(record: JobRecord, state: 'completed' | 'failed', error: string | null): void {
    record.state = state;
    record.error = error;
    record.finishedAt = Date.now();
    this.notify(record);
    this.payloads.delete(record.id);
  }

  private notify(record: JobRecord): void {
    const snapshot = { ...record };
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch (error) {
        this.logger.warn('Job listener failed', { error });
      }
    }
  }
}

export function createJobQueue(options?: JobQueueOptions): JobQueue {
  return new JobQueue(options);
}
