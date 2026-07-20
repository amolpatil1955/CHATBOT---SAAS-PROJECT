import type { Logger } from '@chatbot-pro/shared/logger';

export type JobState = 'queued' | 'running' | 'completed' | 'failed';

/** Handed to a job handler so it can report progress + honor cancellation. */
export interface JobContext {
  jobId: string;
  /** 1-based attempt number (increments on each retry). */
  attempt: number;
  signal: AbortSignal;
  logger: Logger;
  /** Report fractional progress (0..1) with an optional status message. */
  reportProgress(progress: number, message?: string): void;
}

export type JobHandler<P> = (payload: P, context: JobContext) => Promise<void>;

/** Serializable snapshot of a job's lifecycle — safe to expose to a UI. */
export interface JobRecord {
  id: string;
  name: string;
  state: JobState;
  attempt: number;
  maxAttempts: number;
  /** 0..1 */
  progress: number;
  message: string | null;
  error: string | null;
  enqueuedAt: number;
  startedAt: number | null;
  finishedAt: number | null;
}

export interface EnqueueOptions {
  maxAttempts?: number;
  /** Delay before the job first becomes runnable (ms). */
  delayMs?: number;
}

export interface JobQueueOptions {
  concurrency?: number;
  maxAttempts?: number;
  /** Base delay for exponential retry backoff (ms). */
  backoffBaseMs?: number;
  logger?: Logger;
}
