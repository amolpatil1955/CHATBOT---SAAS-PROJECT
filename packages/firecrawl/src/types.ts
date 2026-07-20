/**
 * Types for the Firecrawl v2 crawl API (https://docs.firecrawl.dev).
 *
 * Only the fields we consume are modeled strictly; unknown extras are tolerated
 * so provider additions never break ingestion.
 */

/** Sitemap discovery mode. */
export type FirecrawlSitemapMode = 'skip' | 'include' | 'only';

/** Per-page scrape options passed through to Firecrawl. */
export interface FirecrawlScrapeOptions {
  /** Output formats — we always request `markdown`; `screenshot`/`links` optional. */
  formats?: string[];
  /** Strip nav/boilerplate and keep the main content. */
  onlyMainContent?: boolean;
  /** Extra request headers (e.g. a custom user-agent). */
  headers?: Record<string, string>;
  /** Milliseconds to wait for client-rendered content before scraping. */
  waitFor?: number;
}

/** Request body for `POST /v2/crawl`. */
export interface FirecrawlCrawlRequest {
  /** Base URL to start crawling from. */
  url: string;
  /** Maximum number of pages to crawl. */
  limit?: number;
  /** Maximum discovery depth from the start URL. */
  maxDiscoveryDepth?: number;
  /** How to treat the site's sitemap. */
  sitemap?: FirecrawlSitemapMode;
  /** Follow sibling/parent URLs beyond child paths. */
  crawlEntireDomain?: boolean;
  /** Follow links into subdomains. */
  allowSubdomains?: boolean;
  /** URL pathname regexes to include. */
  includePaths?: string[];
  /** URL pathname regexes to exclude. */
  excludePaths?: string[];
  /** Skip re-scraping the same path with different query parameters. */
  ignoreQueryParameters?: boolean;
  /** Per-page scrape options. */
  scrapeOptions?: FirecrawlScrapeOptions;
}

/** Response from `POST /v2/crawl`. */
export interface FirecrawlStartResult {
  /** The crawl job id used to poll status. */
  id: string;
  /** Echoed status URL, when provided. */
  url?: string;
}

/** Lifecycle status of a crawl job. */
export type FirecrawlCrawlState = 'scraping' | 'completed' | 'failed' | 'cancelled';

/** Metadata Firecrawl extracts per page. */
export interface FirecrawlPageMetadata {
  title?: string;
  description?: string;
  language?: string | string[] | null;
  keywords?: string | string[];
  /** The URL originally requested. */
  sourceURL?: string;
  /** The final URL after redirects. */
  url?: string;
  statusCode?: number;
  /** Open Graph image, when present — used for the source preview. */
  ogImage?: string;
  /** Discovered favicon URL, when present. */
  favicon?: string;
  /** Per-page error message, if the page failed. */
  error?: string | null;
  [key: string]: unknown;
}

/** A single crawled page in the status `data` array. */
export interface FirecrawlPage {
  markdown?: string;
  html?: string | null;
  rawHtml?: string | null;
  links?: string[];
  /** Base64 or URL screenshot, when the `screenshot` format is requested. */
  screenshot?: string | null;
  metadata: FirecrawlPageMetadata;
}

/** Response from `GET /v2/crawl/{id}` (one page of results). */
export interface FirecrawlCrawlStatus {
  status: FirecrawlCrawlState;
  /** Total pages attempted. */
  total: number;
  /** Pages successfully crawled. */
  completed: number;
  creditsUsed?: number;
  expiresAt?: string;
  /** Pagination cursor for the next chunk of `data`, or null when exhausted. */
  next?: string | null;
  /** The crawled pages available in this response. */
  data: FirecrawlPage[];
}

/** Configuration for the Firecrawl client. */
export interface FirecrawlClientConfig {
  /** Bearer API key. When absent, callers should fall back to the fixture client. */
  apiKey?: string;
  /** API base URL (default `https://api.firecrawl.dev`). */
  baseUrl?: string;
  /** Per-request timeout in ms (default 60_000). */
  timeoutMs?: number;
  /** Max retries for transient failures / rate limits (default 3). */
  maxRetries?: number;
  /** Injectable fetch (defaults to global fetch) — handy for tests. */
  fetchImpl?: typeof fetch;
}

/**
 * The common client surface. Both the live HTTP client and the offline fixture
 * client implement this so ingestion code is provider-agnostic.
 */
export interface FirecrawlClient {
  /** `'live'` when backed by the real API, `'fixture'` when running offline. */
  readonly mode: 'live' | 'fixture';
  /** Start a crawl; returns the job id to poll. */
  startCrawl(request: FirecrawlCrawlRequest): Promise<FirecrawlStartResult>;
  /** Fetch the current status + the first page of results. */
  getCrawlStatus(id: string): Promise<FirecrawlCrawlStatus>;
  /** Follow a `next` pagination URL to fetch a further page of results. */
  getCrawlPage(nextUrl: string): Promise<FirecrawlCrawlStatus>;
}

/** Raised for non-retryable Firecrawl API errors (auth, quota, bad request). */
export class FirecrawlError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly retryable = false,
  ) {
    super(message);
    this.name = 'FirecrawlError';
  }
}
