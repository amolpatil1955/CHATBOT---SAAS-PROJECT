import { WebsiteSourceStatus, prisma } from '@chatbot-pro/database';
import { buildCrawlRequest, createFirecrawlClient } from '@chatbot-pro/firecrawl';
import { countWords, markdownToText } from '@chatbot-pro/rag';
import { createLogger } from '@chatbot-pro/shared/logger';

import { enqueueProcessingFor, getIndexingProgressFor } from '../indexing';
import { resolveDashboardStore } from '../store';

import { organizeSiteKnowledge } from './organize';
import {
  aggregateWebsiteStats,
  createWebsiteSource,
  deleteWebsiteSourceRow,
  getKnowledge,
  patchWebsiteSource,
  saveKnowledge,
  snapshotPages,
  upsertPageDocument,
} from './persistence';
import { deleteLive, getLive, patchLive, setLive, upsertPage } from './registry';

import type { SiteKnowledge } from './organize';
import type {
  StartWebsiteInput,
  WebsitePageView,
  WebsitePhase,
  WebsiteSourceSummary,
  WebsiteSourceView,
} from './types';
import type { IndexingPhase } from '../indexing';
import type { WebsiteSource } from '@chatbot-pro/database';
import type { FirecrawlClient, FirecrawlCrawlStatus, FirecrawlPage } from '@chatbot-pro/firecrawl';

const logger = createLogger({ level: 'info', bindings: { service: 'website' } });

const POLL_INTERVAL_MS = 1_000;
const MAX_CRAWL_POLLS = 180;
const MAX_INDEX_POLLS = 600;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Normalize a user-entered URL (add scheme, drop fragment/trailing slash). */
export function normalizeUrl(raw: string): string {
  let value = raw.trim();
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  const url = new URL(value); // throws on invalid input
  url.hash = '';
  if (url.pathname !== '/' && url.pathname.endsWith('/')) {
    url.pathname = url.pathname.replace(/\/+$/, '');
  }
  return url.toString();
}

function isHomepage(pageUrl: string): boolean {
  try {
    const { pathname } = new URL(pageUrl);
    return pathname === '/' || pathname === '';
  } catch {
    return false;
  }
}

function mapIndexPhase(phase: IndexingPhase): WebsitePhase {
  switch (phase) {
    case 'embedding':
      return 'embedding';
    case 'ready':
      return 'saving';
    case 'error':
      return 'error';
    default:
      return 'chunking';
  }
}

interface RunContext {
  sourceId: string;
  storeId: string;
  url: string;
  maxPages: number;
  client: FirecrawlClient;
}

/**
 * Start a website ingestion. Creates the source row + live registry entry, then
 * runs the fetch → extract → chunk → embed pipeline in the background (the HTTP
 * request returns immediately and the UI polls `getWebsiteSourceStatus`).
 */
export async function startWebsiteIngestion(
  input: StartWebsiteInput,
): Promise<{ sourceId: string }> {
  const url = normalizeUrl(input.url);
  const storeId = input.storeId ?? (await resolveDashboardStore());
  const maxPages = Math.max(1, Math.min(input.maxPages ?? 25, 200));
  const sourceId = await createWebsiteSource({ storeId, url, maxPages });
  const client = createFirecrawlClient({}, logger);

  setLive({
    sourceId,
    storeId,
    url,
    phase: 'connecting',
    status: WebsiteSourceStatus.CRAWLING,
    engine: client.mode,
    title: null,
    description: null,
    faviconUrl: null,
    screenshotUrl: null,
    pagesDiscovered: 0,
    pagesCrawled: 0,
    pagesFailed: 0,
    currentUrl: null,
    pages: [],
    chunkCount: 0,
    vectorCount: 0,
    tokenCount: 0,
    sizeBytes: 0,
    error: null,
    startedAt: Date.now(),
    finishedAt: null,
  });

  void runWebsiteIngestion({ sourceId, storeId, url, maxPages, client }).catch((error: unknown) => {
    logger.error('website ingestion crashed', {
      sourceId,
      error: error instanceof Error ? error.message : String(error),
    });
  });

  return { sourceId };
}

/** The full background pipeline for one website source. */
async function runWebsiteIngestion(ctx: RunContext): Promise<void> {
  const { sourceId, storeId, url, maxPages, client } = ctx;
  const rawPages = new Map<string, FirecrawlPage>();

  try {
    await setPhase(sourceId, 'connecting', WebsiteSourceStatus.CRAWLING);

    // ── Discover ────────────────────────────────────────────────────
    await setPhase(sourceId, 'discovering');
    const { id: firecrawlJobId } = await client.startCrawl(
      buildCrawlRequest({ url, limit: maxPages }),
    );
    await patchWebsiteSource(sourceId, { firecrawlJobId });

    // ── Read (poll the crawl) ───────────────────────────────────────
    let status = await client.getCrawlStatus(firecrawlJobId);
    applyCrawlStatus(sourceId, status, rawPages);
    let polls = 0;
    while (status.status === 'scraping' && polls < MAX_CRAWL_POLLS) {
      await delay(POLL_INTERVAL_MS);
      status = await client.getCrawlStatus(firecrawlJobId);
      applyCrawlStatus(sourceId, status, rawPages);
      polls += 1;
    }
    // Drain any paginated remainder.
    let nextUrl = status.next ?? null;
    while (nextUrl) {
      const page = await client.getCrawlPage(nextUrl);
      applyCrawlStatus(sourceId, page, rawPages);
      nextUrl = page.next ?? null;
    }
    if (status.status === 'failed' || status.status === 'cancelled') {
      throw new Error(`Website fetch ${status.status}`);
    }

    // ── Extract + persist Documents ─────────────────────────────────
    await setPhase(sourceId, 'extracting');
    let stored = 0;
    let bytes = 0;
    for (const page of rawPages.values()) {
      const result = await upsertPageDocument({ storeId, websiteSourceId: sourceId, page });
      if (result) {
        stored += 1;
        bytes += result.bytes;
      }
    }

    // Organize the raw crawl into a structured knowledge profile (company,
    // services, products, FAQs, contact, …) so the KB shows an organized
    // repository rather than raw extracted text.
    const knowledge = organizeSiteKnowledge([...rawPages.values()]);
    await saveKnowledge(sourceId, knowledge);

    const live = getLive(sourceId);
    patchLive(sourceId, { pagesCrawled: stored, sizeBytes: bytes });
    await patchWebsiteSource(sourceId, {
      pagesCrawled: stored,
      pagesDiscovered: Math.max(rawPages.size, live?.pagesDiscovered ?? 0),
      sizeBytes: bytes,
      title: live?.title ?? null,
      description: live?.description ?? null,
      faviconUrl: live?.faviconUrl ?? null,
      screenshotUrl: live?.screenshotUrl ?? null,
    });
    if (live) await snapshotPages(sourceId, live.pages);

    if (stored === 0) {
      throw new Error('No readable pages were found on this website');
    }

    // ── Chunk + embed (existing indexing pipeline) ──────────────────
    await setPhase(sourceId, 'chunking', WebsiteSourceStatus.INDEXING);
    await enqueueProcessingFor({ websiteSourceId: sourceId });

    let progress = await getIndexingProgressFor({ websiteSourceId: sourceId });
    let indexPolls = 0;
    for (;;) {
      progress = await getIndexingProgressFor({ websiteSourceId: sourceId });
      const stats = await aggregateWebsiteStats(sourceId);
      patchLive(sourceId, {
        phase: mapIndexPhase(progress.phase),
        chunkCount: stats.chunks,
        vectorCount: stats.vectors,
        tokenCount: stats.tokens,
        sizeBytes: stats.sizeBytes || (getLive(sourceId)?.sizeBytes ?? 0),
      });
      await patchWebsiteSource(sourceId, {
        phase: mapIndexPhase(progress.phase),
        chunkCount: stats.chunks,
        vectorCount: stats.vectors,
        tokenCount: stats.tokens,
      });
      if (progress.phase === 'ready' || progress.phase === 'error') break;
      if (progress.phase === 'idle' && progress.documentsTotal === 0) break;
      indexPolls += 1;
      if (indexPolls >= MAX_INDEX_POLLS) break;
      await delay(POLL_INTERVAL_MS);
    }

    // ── Save + finish ───────────────────────────────────────────────
    const failed = progress.phase === 'error';
    const finalStats = await aggregateWebsiteStats(sourceId);
    await setPhase(
      sourceId,
      failed ? 'error' : 'completed',
      failed ? WebsiteSourceStatus.FAILED : WebsiteSourceStatus.READY,
    );
    patchLive(sourceId, {
      finishedAt: Date.now(),
      chunkCount: finalStats.chunks,
      vectorCount: finalStats.vectors,
      tokenCount: finalStats.tokens,
      sizeBytes: finalStats.sizeBytes || (getLive(sourceId)?.sizeBytes ?? 0),
    });
    await patchWebsiteSource(sourceId, {
      status: failed ? WebsiteSourceStatus.FAILED : WebsiteSourceStatus.READY,
      phase: failed ? 'error' : 'completed',
      chunkCount: finalStats.chunks,
      vectorCount: finalStats.vectors,
      tokenCount: finalStats.tokens,
      finishedAt: new Date(),
      lastIndexedAt: new Date(),
      ...(failed ? { error: 'Indexing failed for one or more pages' } : { error: null }),
    });
    await snapshotPages(sourceId, getLive(sourceId)?.pages ?? []);

    if (!failed) {
      await prisma.store
        .update({ where: { id: storeId }, data: { onboardingWebsiteConnected: true } })
        .catch(() => {});
    }
    logger.info('website ingestion finished', { sourceId, stored, failed });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('website ingestion failed', { sourceId, error: message });
    patchLive(sourceId, {
      phase: 'error',
      status: WebsiteSourceStatus.FAILED,
      error: message,
      finishedAt: Date.now(),
    });
    await patchWebsiteSource(sourceId, {
      status: WebsiteSourceStatus.FAILED,
      phase: 'error',
      error: message,
      finishedAt: new Date(),
    });
  }
}

/** Merge a Firecrawl status snapshot into the live registry + raw page map. */
function applyCrawlStatus(
  sourceId: string,
  status: FirecrawlCrawlStatus,
  rawPages: Map<string, FirecrawlPage>,
): void {
  const live = getLive(sourceId);
  if (!live) return;

  const discovered = Math.max(status.total, live.pagesDiscovered, status.data.length);
  patchLive(sourceId, {
    phase: 'reading',
    pagesDiscovered: discovered,
    pagesCrawled: Math.max(status.completed, rawPages.size),
  });

  for (const page of status.data) {
    const pageUrl = page.metadata.sourceURL ?? page.metadata.url;
    if (!pageUrl || rawPages.has(pageUrl)) continue;
    rawPages.set(pageUrl, page);

    const text = page.markdown ? markdownToText(page.markdown) : '';
    const view: WebsitePageView = {
      url: pageUrl,
      title: page.metadata.title ?? null,
      wordCount: countWords(text),
      status: 'read',
    };
    upsertPage(sourceId, view);
    patchLive(sourceId, { currentUrl: pageUrl });

    // Capture site-level metadata from the homepage for the preview + card.
    if (isHomepage(pageUrl)) {
      patchLive(sourceId, {
        title: page.metadata.title ?? live.title,
        description: page.metadata.description ?? live.description,
        faviconUrl: (page.metadata.favicon as string | undefined) ?? live.faviconUrl,
        screenshotUrl:
          (page.metadata.ogImage as string | undefined) ??
          (typeof page.screenshot === 'string' ? page.screenshot : live.screenshotUrl),
      });
    }
  }
}

async function setPhase(
  sourceId: string,
  phase: WebsitePhase,
  status?: WebsiteSourceStatus,
): Promise<void> {
  patchLive(sourceId, { phase, ...(status ? { status } : {}) });
  await patchWebsiteSource(sourceId, { phase, ...(status ? { status } : {}) });
}

/** Live status combining the in-memory registry (in-flight) + DB (durable). */
export async function getWebsiteSourceStatus(
  sourceId: string,
  storeId?: string,
): Promise<WebsiteSourceView | null> {
  const row = await prisma.websiteSource.findFirst({
    where: { id: sourceId, ...(storeId ? { storeId } : {}) },
  });
  const live = getLive(sourceId);
  if (!row && !live) return null;

  const indexing = await getIndexingProgressFor({ websiteSourceId: sourceId });
  const status = live?.status ?? row?.status ?? WebsiteSourceStatus.QUEUED;
  const phase = (live?.phase ?? (row?.phase as WebsitePhase | null) ?? 'queued') as WebsitePhase;
  const pages: WebsitePageView[] =
    live?.pages ?? (row?.pages as unknown as WebsitePageView[] | null) ?? [];

  return {
    id: sourceId,
    url: live?.url ?? row?.url ?? '',
    title: live?.title ?? row?.title ?? null,
    description: live?.description ?? row?.description ?? null,
    faviconUrl: live?.faviconUrl ?? row?.faviconUrl ?? null,
    screenshotUrl: live?.screenshotUrl ?? row?.screenshotUrl ?? null,
    status,
    phase,
    engine: live?.engine ?? 'live',
    pagesDiscovered: live?.pagesDiscovered ?? row?.pagesDiscovered ?? 0,
    pagesCrawled: live?.pagesCrawled ?? row?.pagesCrawled ?? 0,
    pagesFailed: live?.pagesFailed ?? row?.pagesFailed ?? 0,
    currentUrl: live?.currentUrl ?? row?.currentUrl ?? null,
    chunkCount: live?.chunkCount ?? row?.chunkCount ?? 0,
    vectorCount: live?.vectorCount ?? row?.vectorCount ?? 0,
    tokenCount: live?.tokenCount ?? row?.tokenCount ?? 0,
    sizeBytes: live?.sizeBytes ?? row?.sizeBytes ?? 0,
    pages,
    indexing,
    error: live?.error ?? row?.error ?? null,
    createdAt: (row?.createdAt ?? new Date()).toISOString(),
    startedAt: row?.startedAt?.toISOString() ?? null,
    finishedAt: row?.finishedAt?.toISOString() ?? null,
    lastIndexedAt: row?.lastIndexedAt?.toISOString() ?? null,
    done: status === WebsiteSourceStatus.READY || status === WebsiteSourceStatus.FAILED,
  };
}

function toSummary(row: WebsiteSource): WebsiteSourceSummary {
  return {
    id: row.id,
    url: row.url,
    title: row.title,
    faviconUrl: row.faviconUrl,
    status: row.status,
    phase: (row.phase as WebsitePhase | null) ?? 'queued',
    pagesCrawled: row.pagesCrawled,
    chunkCount: row.chunkCount,
    vectorCount: row.vectorCount,
    tokenCount: row.tokenCount,
    sizeBytes: row.sizeBytes,
    lastIndexedAt: row.lastIndexedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

/** The organized knowledge profile for a website source (KB sections view). */
export async function getWebsiteKnowledge(
  sourceId: string,
  storeId?: string,
): Promise<SiteKnowledge | null> {
  const sid = storeId ?? (await resolveDashboardStore());
  return getKnowledge(sourceId, sid);
}

/** List every website source for a store (newest first). */
export async function listWebsiteSources(storeId?: string): Promise<WebsiteSourceSummary[]> {
  const sid = storeId ?? (await resolveDashboardStore());
  const rows = await prisma.websiteSource.findMany({
    where: { storeId: sid },
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(toSummary);
}

/** Delete a website source + all of its documents. */
export async function deleteWebsiteSource(sourceId: string, storeId?: string): Promise<boolean> {
  const sid = storeId ?? (await resolveDashboardStore());
  const ok = await deleteWebsiteSourceRow(sourceId, sid);
  if (ok) deleteLive(sourceId);
  return ok;
}

/** Re-fetch + re-index an existing website source. */
export async function reindexWebsiteSource(sourceId: string, storeId?: string): Promise<boolean> {
  const sid = storeId ?? (await resolveDashboardStore());
  const row = await prisma.websiteSource.findFirst({ where: { id: sourceId, storeId: sid } });
  if (!row) return false;

  const client = createFirecrawlClient({}, logger);
  setLive({
    sourceId,
    storeId: sid,
    url: row.url,
    phase: 'connecting',
    status: WebsiteSourceStatus.CRAWLING,
    engine: client.mode,
    title: row.title,
    description: row.description,
    faviconUrl: row.faviconUrl,
    screenshotUrl: row.screenshotUrl,
    pagesDiscovered: 0,
    pagesCrawled: 0,
    pagesFailed: 0,
    currentUrl: null,
    pages: [],
    chunkCount: 0,
    vectorCount: 0,
    tokenCount: 0,
    sizeBytes: 0,
    error: null,
    startedAt: Date.now(),
    finishedAt: null,
  });
  await patchWebsiteSource(sourceId, {
    status: WebsiteSourceStatus.CRAWLING,
    phase: 'connecting',
    error: null,
    finishedAt: null,
    startedAt: new Date(),
  });

  void runWebsiteIngestion({
    sourceId,
    storeId: sid,
    url: row.url,
    maxPages: row.maxPages,
    client,
  }).catch((error: unknown) => {
    logger.error('website reindex crashed', {
      sourceId,
      error: error instanceof Error ? error.message : String(error),
    });
  });
  return true;
}
