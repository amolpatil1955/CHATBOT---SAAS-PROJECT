import type { IndexingProgress } from '../indexing';
import type { WebsiteSourceStatus } from '@chatbot-pro/database';

/** Fine-grained phase driving the animated multi-step fetch UI. */
export type WebsitePhase =
  | 'queued'
  | 'connecting'
  | 'discovering'
  | 'reading'
  | 'extracting'
  | 'chunking'
  | 'embedding'
  | 'saving'
  | 'completed'
  | 'error';

/** Per-page lifecycle status. */
export type WebsitePageStatus = 'reading' | 'read' | 'indexed' | 'failed';

/** A single page discovered/read during ingestion. */
export interface WebsitePageView {
  url: string;
  title: string | null;
  wordCount: number;
  status: WebsitePageStatus;
}

/** Input to start a website ingestion. */
export interface StartWebsiteInput {
  url: string;
  storeId?: string;
  /** Max pages to fetch (clamped 1–200). */
  maxPages?: number;
}

/** Full live status of a website source, returned to the polling UI. */
export interface WebsiteSourceView {
  id: string;
  url: string;
  title: string | null;
  description: string | null;
  faviconUrl: string | null;
  screenshotUrl: string | null;
  status: WebsiteSourceStatus;
  phase: WebsitePhase;
  /** `'fixture'` when running the offline demo engine (no FIRECRAWL_API_KEY). */
  engine: 'live' | 'fixture';
  pagesDiscovered: number;
  pagesCrawled: number;
  pagesFailed: number;
  currentUrl: string | null;
  chunkCount: number;
  vectorCount: number;
  tokenCount: number;
  sizeBytes: number;
  pages: WebsitePageView[];
  indexing: IndexingProgress;
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  lastIndexedAt: string | null;
  /** True once the source is READY or FAILED — the poller can stop. */
  done: boolean;
}

/** Compact summary for the sources list / cards grid. */
export interface WebsiteSourceSummary {
  id: string;
  url: string;
  title: string | null;
  faviconUrl: string | null;
  status: WebsiteSourceStatus;
  phase: WebsitePhase;
  pagesCrawled: number;
  chunkCount: number;
  vectorCount: number;
  tokenCount: number;
  sizeBytes: number;
  lastIndexedAt: string | null;
  createdAt: string;
}
