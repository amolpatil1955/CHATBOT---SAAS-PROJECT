/**
 * @chatbot-pro/firecrawl — the single website-ingestion engine.
 *
 * Wraps the Firecrawl v2 crawl API behind a small, provider-agnostic client
 * interface with retry, timeout, and rate-limit handling. When no API key is
 * configured it transparently falls back to an offline fixture so the whole
 * ingestion pipeline runs in development and tests without network or credits.
 */
import { FirecrawlHttpClient } from './client';
import { FirecrawlFixtureClient } from './fixture';

import type { FirecrawlClient, FirecrawlClientConfig, FirecrawlCrawlRequest } from './types';
import type { Logger } from '@chatbot-pro/shared/logger';

export * from './types';
export { FirecrawlHttpClient } from './client';
export { FirecrawlFixtureClient } from './fixture';

/** Placeholder values that should be treated as "no key configured". */
const PLACEHOLDER_KEYS = new Set(['', 'changeme', 'your-api-key', 'todo', 'fc-xxx']);

/** Normalize an API key, returning null for blank/placeholder values. */
export function normalizeFirecrawlKey(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (PLACEHOLDER_KEYS.has(trimmed.toLowerCase())) return null;
  return trimmed;
}

/** Whether a usable Firecrawl API key is configured (env or explicit). */
export function isFirecrawlConfigured(config: FirecrawlClientConfig = {}): boolean {
  return normalizeFirecrawlKey(config.apiKey ?? process.env.FIRECRAWL_API_KEY) !== null;
}

/**
 * Create a Firecrawl client. Returns the live HTTP client when a valid key is
 * present (via config or `FIRECRAWL_API_KEY`), otherwise the offline fixture.
 */
export function createFirecrawlClient(
  config: FirecrawlClientConfig = {},
  logger?: Logger,
): FirecrawlClient {
  const apiKey = normalizeFirecrawlKey(config.apiKey ?? process.env.FIRECRAWL_API_KEY);
  if (!apiKey) return new FirecrawlFixtureClient();
  return new FirecrawlHttpClient({ ...config, apiKey }, logger);
}

/** Defaults applied to every crawl request. */
const DEFAULT_PAGE_LIMIT = 25;

/** Fill a crawl request with sensible defaults for knowledge-base ingestion. */
export function buildCrawlRequest(input: {
  url: string;
  limit?: number;
  includeScreenshot?: boolean;
}): FirecrawlCrawlRequest {
  const formats = ['markdown', 'links'];
  if (input.includeScreenshot) formats.push('screenshot');
  return {
    url: input.url,
    limit: Math.max(1, Math.min(input.limit ?? DEFAULT_PAGE_LIMIT, 200)),
    sitemap: 'include',
    // Treat `/page` and `/page?utm=…` as one page: query-string variants are
    // near-duplicates that waste credits and pollute the knowledge base.
    ignoreQueryParameters: true,
    scrapeOptions: {
      formats,
      onlyMainContent: true,
    },
  };
}
