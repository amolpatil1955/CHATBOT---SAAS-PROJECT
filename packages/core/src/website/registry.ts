import type { WebsitePageView, WebsitePhase } from './types';
import type { WebsiteSourceStatus } from '@chatbot-pro/database';

/**
 * In-memory live state for in-flight website ingestions. This is the source of
 * truth for polling while a fetch is running (the DB row is the durable
 * fallback once it finishes). Cached on `globalThis` so it survives Next.js hot
 * reloads within a single server process.
 */
export interface LiveWebsite {
  sourceId: string;
  storeId: string;
  url: string;
  phase: WebsitePhase;
  status: WebsiteSourceStatus;
  engine: 'live' | 'fixture';
  title: string | null;
  description: string | null;
  faviconUrl: string | null;
  screenshotUrl: string | null;
  pagesDiscovered: number;
  pagesCrawled: number;
  pagesFailed: number;
  currentUrl: string | null;
  pages: WebsitePageView[];
  chunkCount: number;
  vectorCount: number;
  tokenCount: number;
  sizeBytes: number;
  error: string | null;
  startedAt: number;
  finishedAt: number | null;
}

const globalForRegistry = globalThis as unknown as {
  __websiteRegistry?: Map<string, LiveWebsite>;
};

const registry: Map<string, LiveWebsite> =
  globalForRegistry.__websiteRegistry ?? new Map<string, LiveWebsite>();

if (!globalForRegistry.__websiteRegistry) {
  globalForRegistry.__websiteRegistry = registry;
}

export function setLive(live: LiveWebsite): void {
  registry.set(live.sourceId, live);
}

export function getLive(sourceId: string): LiveWebsite | undefined {
  return registry.get(sourceId);
}

export function patchLive(sourceId: string, patch: Partial<LiveWebsite>): LiveWebsite | undefined {
  const current = registry.get(sourceId);
  if (!current) return undefined;
  Object.assign(current, patch);
  return current;
}

/** Add or update a page (deduped by URL), preserving discovery order. */
export function upsertPage(sourceId: string, page: WebsitePageView): void {
  const current = registry.get(sourceId);
  if (!current) return;
  const idx = current.pages.findIndex((p) => p.url === page.url);
  if (idx === -1) current.pages.push(page);
  else current.pages[idx] = page;
}

export function deleteLive(sourceId: string): void {
  registry.delete(sourceId);
}
