import { createHash } from 'node:crypto';

import { DEFAULT_EMBEDDING_BATCH_SIZE } from '@chatbot-pro/shared/constants';
import { noopLogger } from '@chatbot-pro/shared/logger';
import { sleep } from '@chatbot-pro/shared/utils';

import type { EmbeddingProvider } from '@chatbot-pro/ai';
import type { Logger } from '@chatbot-pro/shared/logger';

export interface EmbeddingServiceOptions {
  /** Max texts per provider request. */
  batchSize?: number;
  /** Concurrent in-flight requests. */
  concurrency?: number;
  /** Extra attempts after the first on failure. */
  maxRetries?: number;
  /** Base backoff between retries (ms). */
  backoffBaseMs?: number;
  /** Minimum spacing between requests (rate limiting, ms). */
  minRequestIntervalMs?: number;
  /** Max cached vectors (LRU). Deduplicates identical text across documents. */
  cacheSize?: number;
  logger?: Logger;
}

function hashText(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

function batchArray<T>(items: T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += size) batches.push(items.slice(i, i + size));
  return batches;
}

/**
 * Embedding Service + Batch Processor. Wraps any {@link EmbeddingProvider} with
 * batching, bounded concurrency, retries with backoff, request rate limiting,
 * and an LRU cache (so identical text is embedded once). Memory-efficient: only
 * the unique, uncached texts are sent, and results stream back into place.
 */
export class EmbeddingService {
  private readonly batchSize: number;
  private readonly concurrency: number;
  private readonly maxRetries: number;
  private readonly backoffBaseMs: number;
  private readonly minRequestIntervalMs: number;
  private readonly cacheSize: number;
  private readonly logger: Logger;

  private readonly cache = new Map<string, number[]>();
  private nextAllowed = 0;

  constructor(
    private readonly provider: EmbeddingProvider,
    options: EmbeddingServiceOptions = {},
  ) {
    this.batchSize = Math.max(1, options.batchSize ?? DEFAULT_EMBEDDING_BATCH_SIZE);
    this.concurrency = Math.max(1, options.concurrency ?? 3);
    this.maxRetries = Math.max(0, options.maxRetries ?? 3);
    this.backoffBaseMs = Math.max(0, options.backoffBaseMs ?? 500);
    this.minRequestIntervalMs = Math.max(0, options.minRequestIntervalMs ?? 0);
    this.cacheSize = Math.max(0, options.cacheSize ?? 5000);
    this.logger = (options.logger ?? noopLogger).child({ component: 'embeddings' });
  }

  get dimensions(): number {
    return this.provider.dimensions;
  }

  /** Embed texts, returning vectors aligned to the input order. */
  async embed(texts: string[]): Promise<number[][]> {
    const result = new Array<number[]>(texts.length);

    // Collect unique, uncached texts (dedupe within the request too).
    const missing = new Map<string, { text: string; indices: number[] }>();
    texts.forEach((text, index) => {
      const hash = hashText(text);
      const cached = this.cacheGet(hash);
      if (cached) {
        result[index] = cached;
        return;
      }
      const entry = missing.get(hash);
      if (entry) entry.indices.push(index);
      else missing.set(hash, { text, indices: [index] });
    });

    const unique = [...missing.entries()].map(([hash, entry]) => ({ hash, ...entry }));
    if (unique.length === 0) return result;

    const batches = batchArray(unique, this.batchSize);
    const embedded = await this.runWithConcurrency(batches, (batch) =>
      this.embedBatch(batch.map((entry) => entry.text)),
    );

    batches.forEach((batch, batchIndex) => {
      const vectors = embedded[batchIndex]!;
      batch.forEach((entry, offset) => {
        const vector = vectors[offset]!;
        this.cacheSet(entry.hash, vector);
        for (const index of entry.indices) result[index] = vector;
      });
    });

    return result;
  }

  private async embedBatch(texts: string[]): Promise<number[][]> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      await this.rateLimit();
      try {
        return await this.provider.embed(texts);
      } catch (error) {
        lastError = error;
        if (attempt < this.maxRetries) {
          const backoff = this.backoffBaseMs * 2 ** attempt;
          this.logger.warn('Embedding batch failed — retrying', {
            attempt: attempt + 1,
            backoffMs: backoff,
            size: texts.length,
            error,
          });
          await sleep(backoff);
        }
      }
    }
    throw lastError instanceof Error ? lastError : new Error('Embedding request failed');
  }

  private async rateLimit(): Promise<void> {
    if (this.minRequestIntervalMs <= 0) return;
    const now = Date.now();
    const scheduled = Math.max(now, this.nextAllowed);
    this.nextAllowed = scheduled + this.minRequestIntervalMs;
    const delay = scheduled - now;
    if (delay > 0) await sleep(delay);
  }

  private async runWithConcurrency<T, R>(
    items: T[],
    worker: (item: T) => Promise<R>,
  ): Promise<R[]> {
    const results = new Array<R>(items.length);
    let cursor = 0;
    const runners = Array.from({ length: Math.min(this.concurrency, items.length) }, async () => {
      for (;;) {
        const index = cursor;
        cursor += 1;
        if (index >= items.length) break;
        results[index] = await worker(items[index]!);
      }
    });
    await Promise.all(runners);
    return results;
  }

  private cacheGet(hash: string): number[] | undefined {
    if (this.cacheSize === 0) return undefined;
    const value = this.cache.get(hash);
    if (value) {
      this.cache.delete(hash);
      this.cache.set(hash, value);
    }
    return value;
  }

  private cacheSet(hash: string, vector: number[]): void {
    if (this.cacheSize === 0) return;
    this.cache.set(hash, vector);
    if (this.cache.size > this.cacheSize) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
  }
}
