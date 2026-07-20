import { noopLogger } from '@chatbot-pro/shared/logger';

import { FirecrawlError } from './types';

import type {
  FirecrawlClient,
  FirecrawlClientConfig,
  FirecrawlCrawlRequest,
  FirecrawlCrawlStatus,
  FirecrawlStartResult,
} from './types';
import type { Logger } from '@chatbot-pro/shared/logger';

const DEFAULT_BASE_URL = 'https://api.firecrawl.dev';
const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_MAX_RETRIES = 3;

/** Sleep helper that resolves after `ms`. */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Exponential backoff with full jitter, capped at 20s. */
function backoffMs(attempt: number): number {
  const base = Math.min(20_000, 500 * 2 ** attempt);
  return Math.round(base / 2 + Math.random() * (base / 2));
}

/**
 * HTTP client for the Firecrawl v2 crawl API.
 *
 * Every request is bounded by an AbortController timeout and retried on
 * transient failures (429 rate limits — honoring `Retry-After` — and 5xx /
 * network errors) with exponential backoff. 4xx (except 429) fail fast.
 */
export class FirecrawlHttpClient implements FirecrawlClient {
  readonly mode = 'live' as const;

  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;
  private readonly logger: Logger;

  constructor(config: FirecrawlClientConfig & { apiKey: string }, logger: Logger = noopLogger) {
    this.apiKey = config.apiKey;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, '');
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = config.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.fetchImpl = config.fetchImpl ?? fetch;
    this.logger = logger.child({ service: 'firecrawl' });
  }

  async startCrawl(request: FirecrawlCrawlRequest): Promise<FirecrawlStartResult> {
    const body = await this.request<{ success?: boolean; id?: string; url?: string }>(
      'POST',
      `${this.baseUrl}/v2/crawl`,
      request,
    );
    if (!body.id) {
      throw new FirecrawlError('Firecrawl did not return a crawl id', undefined, false);
    }
    this.logger.info('crawl started', { id: body.id, url: request.url });
    return { id: body.id, ...(body.url ? { url: body.url } : {}) };
  }

  async getCrawlStatus(id: string): Promise<FirecrawlCrawlStatus> {
    return this.getCrawlPage(`${this.baseUrl}/v2/crawl/${encodeURIComponent(id)}`);
  }

  async getCrawlPage(nextUrl: string): Promise<FirecrawlCrawlStatus> {
    const body = await this.request<Partial<FirecrawlCrawlStatus>>('GET', nextUrl);
    return {
      status: body.status ?? 'scraping',
      total: body.total ?? 0,
      completed: body.completed ?? 0,
      ...(typeof body.creditsUsed === 'number' ? { creditsUsed: body.creditsUsed } : {}),
      ...(body.expiresAt ? { expiresAt: body.expiresAt } : {}),
      next: body.next ?? null,
      data: Array.isArray(body.data) ? body.data : [],
    };
  }

  /** Issue one request with timeout + retry/backoff, parsing JSON on success. */
  private async request<T>(method: 'GET' | 'POST', url: string, payload?: unknown): Promise<T> {
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchImpl(url, {
          method,
          headers: {
            authorization: `Bearer ${this.apiKey}`,
            ...(payload ? { 'content-type': 'application/json' } : {}),
          },
          ...(payload ? { body: JSON.stringify(payload) } : {}),
          signal: controller.signal,
        });

        if (response.ok) {
          return (await response.json()) as T;
        }

        // Rate limited — honor Retry-After, then back off and retry.
        if (response.status === 429) {
          const retryAfter = Number(response.headers.get('retry-after'));
          const wait =
            Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : backoffMs(attempt);
          this.logger.warn('rate limited, retrying', { attempt, waitMs: wait });
          lastError = new FirecrawlError('Firecrawl rate limit exceeded', 429, true);
          if (attempt < this.maxRetries) {
            await delay(wait);
            continue;
          }
          throw lastError;
        }

        // Retry transient server errors; fail fast on client errors.
        const message = await this.errorMessage(response);
        if (response.status >= 500 && attempt < this.maxRetries) {
          this.logger.warn('server error, retrying', { attempt, status: response.status });
          lastError = new FirecrawlError(message, response.status, true);
          await delay(backoffMs(attempt));
          continue;
        }
        throw new FirecrawlError(message, response.status, response.status >= 500);
      } catch (error) {
        // Abort/network errors are transient — retry until attempts exhausted.
        if (error instanceof FirecrawlError && !error.retryable) throw error;
        lastError = error;
        const isTimeout = error instanceof Error && error.name === 'AbortError';
        this.logger.warn('request failed, retrying', {
          attempt,
          reason: isTimeout ? 'timeout' : (error as Error).message,
        });
        if (attempt < this.maxRetries) {
          await delay(backoffMs(attempt));
          continue;
        }
      } finally {
        clearTimeout(timer);
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new FirecrawlError('Firecrawl request failed after retries', undefined, true);
  }

  private async errorMessage(response: Response): Promise<string> {
    try {
      const body = (await response.json()) as { error?: string; message?: string };
      return `Firecrawl ${response.status}: ${body.error ?? body.message ?? response.statusText}`;
    } catch {
      return `Firecrawl ${response.status}: ${response.statusText}`;
    }
  }
}
