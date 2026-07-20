import { createHash } from 'node:crypto';

import { DocumentSource, DocumentStatus, WebsiteSourceStatus, prisma } from '@chatbot-pro/database';
import { knowledgeEventBus } from '@chatbot-pro/events';
import { cleanMarkdown, countWords, markdownToText } from '@chatbot-pro/rag';

import { extractPageMedia } from './organize';

import type { SiteKnowledge } from './organize';
import type { WebsitePageView } from './types';
import type { Prisma } from '@chatbot-pro/database';
import type { FirecrawlPage } from '@chatbot-pro/firecrawl';

function sha256(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}

/** Create the WebsiteSource row (QUEUED) that anchors an ingestion. */
export async function createWebsiteSource(input: {
  storeId: string;
  url: string;
  maxPages: number;
}): Promise<string> {
  const row = await prisma.websiteSource.create({
    data: {
      storeId: input.storeId,
      url: input.url,
      status: WebsiteSourceStatus.QUEUED,
      phase: 'queued',
      maxPages: input.maxPages,
      startedAt: new Date(),
    },
    select: { id: true },
  });
  return row.id;
}

/** Patch selected columns on a WebsiteSource row. */
export async function patchWebsiteSource(
  id: string,
  data: Prisma.WebsiteSourceUpdateInput,
): Promise<void> {
  await prisma.websiteSource.update({ where: { id }, data }).catch(() => {});
}

/** Persist a snapshot of read pages onto the row (durable fallback for the UI). */
export async function snapshotPages(id: string, pages: WebsitePageView[]): Promise<void> {
  await patchWebsiteSource(id, { pages: pages as unknown as Prisma.InputJsonValue });
}

/** Persist the organized knowledge profile + image count for the KB UI. */
export async function saveKnowledge(id: string, knowledge: SiteKnowledge): Promise<void> {
  await patchWebsiteSource(id, {
    knowledge: knowledge as unknown as Prisma.InputJsonValue,
    imageCount: knowledge.imageCount,
  });
}

/** Read back the organized knowledge profile for a website source. */
export async function getKnowledge(
  sourceId: string,
  storeId: string,
): Promise<SiteKnowledge | null> {
  const row = await prisma.websiteSource.findFirst({
    where: { id: sourceId, storeId },
    select: { knowledge: true },
  });
  return (row?.knowledge as unknown as SiteKnowledge | null) ?? null;
}

/**
 * Upsert one Firecrawl page as a Document (source=WEBSITE, status=PENDING) so
 * the indexing pipeline can chunk + embed it. Returns the document id, or null
 * when the page has no usable text.
 */
export async function upsertPageDocument(input: {
  storeId: string;
  websiteSourceId: string;
  page: FirecrawlPage;
}): Promise<{ documentId: string; wordCount: number; bytes: number } | null> {
  const { page } = input;
  const url = page.metadata.sourceURL ?? page.metadata.url;
  const markdownRaw = page.markdown?.trim();
  if (!url || !markdownRaw) return null;

  const markdown = cleanMarkdown(markdownRaw);
  const text = markdownToText(markdown);
  if (text.trim().length === 0) return null;

  const contentHash = sha256(text);
  const wordCount = countWords(text);
  const language = Array.isArray(page.metadata.language)
    ? (page.metadata.language[0] ?? null)
    : (page.metadata.language ?? null);

  // Images + product details ride along on the Document so retrieval can answer
  // with a product card (image, name, price, source link).
  const media = extractPageMedia(page) as unknown as Prisma.InputJsonValue;

  const doc = await prisma.document.upsert({
    where: { storeId_url: { storeId: input.storeId, url } },
    create: {
      storeId: input.storeId,
      source: DocumentSource.WEBSITE,
      websiteSourceId: input.websiteSourceId,
      url,
      title: page.metadata.title ?? null,
      description: page.metadata.description ?? null,
      language,
      status: DocumentStatus.PENDING,
      contentMarkdown: markdown,
      contentText: text,
      wordCount,
      contentHash,
      media,
    },
    update: {
      source: DocumentSource.WEBSITE,
      websiteSourceId: input.websiteSourceId,
      title: page.metadata.title ?? null,
      description: page.metadata.description ?? null,
      language,
      status: DocumentStatus.PENDING,
      contentMarkdown: markdown,
      contentText: text,
      wordCount,
      contentHash,
      media,
      processingError: null,
    },
    select: { id: true },
  });

  knowledgeEventBus.emit('document.created', {
    storeId: input.storeId,
    documentId: doc.id,
    url,
  });

  return { documentId: doc.id, wordCount, bytes: Buffer.byteLength(text, 'utf8') };
}

/** Aggregate chunk/vector/token/size stats for a website source. */
export async function aggregateWebsiteStats(sourceId: string): Promise<{
  chunks: number;
  vectors: number;
  tokens: number;
  sizeBytes: number;
}> {
  const [chunkAgg, docAgg] = await Promise.all([
    prisma.documentChunk.aggregate({
      where: { document: { websiteSourceId: sourceId } },
      _sum: { tokenEstimate: true, charCount: true },
      _count: { _all: true },
    }),
    prisma.document.aggregate({
      where: { websiteSourceId: sourceId },
      _sum: { vectorCount: true },
    }),
  ]);
  return {
    chunks: chunkAgg._count._all,
    vectors: docAgg._sum.vectorCount ?? 0,
    tokens: chunkAgg._sum.tokenEstimate ?? 0,
    sizeBytes: chunkAgg._sum.charCount ?? 0,
  };
}

/** Delete a website source and every document it produced (chunks cascade). */
export async function deleteWebsiteSourceRow(sourceId: string, storeId: string): Promise<boolean> {
  const row = await prisma.websiteSource.findFirst({
    where: { id: sourceId, storeId },
    select: { id: true },
  });
  if (!row) return false;
  await prisma.document.deleteMany({ where: { websiteSourceId: sourceId, storeId } });
  await prisma.websiteSource.delete({ where: { id: sourceId } });
  return true;
}
