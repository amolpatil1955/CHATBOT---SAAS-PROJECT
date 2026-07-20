import { DocumentSource, DocumentStatus, WebsiteSourceStatus, prisma } from '@chatbot-pro/database';

import { enqueueReindexDocument } from '../indexing/queue';
import { resolveDashboardStore } from '../store';
import { deleteUpload } from '../uploads/service';
import { deleteWebsiteSource } from '../website';

/**
 * Knowledge Base source model — the central, unified view of everything the AI
 * has learned. A "source" groups the underlying {@link Document}s by origin
 * (a website fetched via Firecrawl, an uploaded file, the Shopify catalog, or
 * manual entries) and reports real, aggregated indexing stats.
 */

export type KnowledgeSourceKind = 'website' | 'file' | 'shopify' | 'manual';
export type KnowledgeSourceStatus = 'indexed' | 'processing' | 'failed' | 'empty';

export interface KnowledgeSource {
  id: string;
  kind: KnowledgeSourceKind;
  name: string;
  detail: string;
  status: KnowledgeSourceStatus;
  documents: number;
  chunks: number;
  embeddings: number;
  tokens: number;
  sizeBytes: number | null;
  /** Distinct images discovered while training (website sources only). */
  imageCount: number | null;
  lastIndexedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const WORDS_TO_TOKENS = 1.33;
const SHOPIFY_SOURCES = new Set<DocumentSource>([
  DocumentSource.SHOPIFY_PRODUCT,
  DocumentSource.SHOPIFY_COLLECTION,
  DocumentSource.SHOPIFY_PAGE,
  DocumentSource.SHOPIFY_ARTICLE,
  DocumentSource.SHOPIFY_POLICY,
]);

interface DocRow {
  id: string;
  source: DocumentSource;
  url: string | null;
  title: string | null;
  status: DocumentStatus;
  wordCount: number;
  chunkCount: number;
  vectorCount: number;
  indexedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  websiteSourceId: string | null;
}

function statusOf(docs: DocRow[]): KnowledgeSourceStatus {
  if (docs.length === 0) return 'empty';
  if (docs.some((d) => d.status === DocumentStatus.FAILED)) return 'failed';
  if (docs.some((d) => d.status !== DocumentStatus.INDEXED)) return 'processing';
  const vectors = docs.reduce((s, d) => s + d.vectorCount, 0);
  return vectors > 0 ? 'indexed' : 'empty';
}

function aggregate(
  id: string,
  kind: KnowledgeSourceKind,
  name: string,
  detail: string,
  docs: DocRow[],
  sizeBytes: number | null,
): KnowledgeSource {
  const chunks = docs.reduce((s, d) => s + d.chunkCount, 0);
  const embeddings = docs.reduce((s, d) => s + d.vectorCount, 0);
  const words = docs.reduce((s, d) => s + d.wordCount, 0);
  const indexedDates = docs.map((d) => d.indexedAt).filter((d): d is Date => d !== null);
  const created = docs.reduce<Date | null>(
    (min, d) => (!min || d.createdAt < min ? d.createdAt : min),
    null,
  );
  const updated = docs.reduce<Date | null>(
    (max, d) => (!max || d.updatedAt > max ? d.updatedAt : max),
    null,
  );
  return {
    id,
    kind,
    name,
    detail,
    status: statusOf(docs),
    documents: docs.length,
    chunks,
    embeddings,
    tokens: Math.round(words * WORDS_TO_TOKENS),
    sizeBytes,
    imageCount: null,
    lastIndexedAt: indexedDates.length
      ? new Date(Math.max(...indexedDates.map((d) => d.getTime()))).toISOString()
      : null,
    createdAt: (created ?? new Date()).toISOString(),
    updatedAt: (updated ?? new Date()).toISOString(),
  };
}

const hostOf = (url: string | null): string => {
  if (!url) return 'Website';
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

/** All knowledge sources for a store, with real aggregated stats. */
export async function listKnowledgeSources(storeId?: string): Promise<KnowledgeSource[]> {
  const sid = storeId ?? (await resolveDashboardStore());

  const [docs, websiteSources, uploads] = await Promise.all([
    prisma.document.findMany({
      where: { storeId: sid },
      select: {
        id: true,
        source: true,
        url: true,
        title: true,
        status: true,
        wordCount: true,
        chunkCount: true,
        vectorCount: true,
        indexedAt: true,
        createdAt: true,
        updatedAt: true,
        websiteSourceId: true,
      },
    }),
    prisma.websiteSource.findMany({
      where: { storeId: sid },
      select: {
        id: true,
        url: true,
        title: true,
        status: true,
        sizeBytes: true,
        imageCount: true,
        lastIndexedAt: true,
        createdAt: true,
      },
    }),
    prisma.uploadedFile.findMany({
      where: { storeId: sid },
      select: {
        id: true,
        filename: true,
        contentType: true,
        sizeBytes: true,
        documentId: true,
        createdAt: true,
      },
    }),
  ]);

  const byId = new Map(docs.map((d) => [d.id, d as DocRow]));
  const claimed = new Set<string>();
  const sources: KnowledgeSource[] = [];

  // Website sources (one per Firecrawl-fetched site).
  for (const site of websiteSources) {
    const siteDocs = docs.filter((d) => d.websiteSourceId === site.id) as DocRow[];
    siteDocs.forEach((d) => claimed.add(d.id));
    const src = aggregate(
      `web:${site.id}`,
      'website',
      site.title ?? hostOf(site.url),
      site.url,
      siteDocs,
      site.sizeBytes || null,
    );
    // Prefer the source row's own lifecycle when the fetch/index is in flight.
    if (site.status === WebsiteSourceStatus.FAILED) src.status = 'failed';
    else if (site.status !== WebsiteSourceStatus.READY && src.status === 'empty') {
      src.status = 'processing';
    }
    if (site.lastIndexedAt) src.lastIndexedAt = site.lastIndexedAt.toISOString();
    src.createdAt = site.createdAt.toISOString();
    src.imageCount = site.imageCount;
    sources.push(src);
  }

  // File sources (one per uploaded file).
  for (const file of uploads) {
    const doc = file.documentId ? byId.get(file.documentId) : undefined;
    const fileDocs = doc ? [doc] : [];
    fileDocs.forEach((d) => claimed.add(d.id));
    const src = aggregate(
      `file:${file.id}`,
      'file',
      file.filename,
      file.contentType,
      fileDocs,
      file.sizeBytes,
    );
    // Files carry their own created-at even before a document exists.
    src.createdAt = file.createdAt.toISOString();
    sources.push(src);
  }

  // Shopify catalog (all Shopify docs not already claimed).
  const shopifyDocs = docs.filter(
    (d) => !claimed.has(d.id) && SHOPIFY_SOURCES.has(d.source),
  ) as DocRow[];
  if (shopifyDocs.length > 0) {
    sources.push(
      aggregate(
        'shopify',
        'shopify',
        'Shopify Catalog',
        'Products, collections & pages',
        shopifyDocs,
        null,
      ),
    );
  }

  // Manual / other remaining docs.
  const manualDocs = docs.filter(
    (d) => !claimed.has(d.id) && !SHOPIFY_SOURCES.has(d.source),
  ) as DocRow[];
  if (manualDocs.length > 0) {
    sources.push(
      aggregate('manual', 'manual', 'Manual entries', 'Manually added documents', manualDocs, null),
    );
  }

  return sources.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Resolve the `Document` ids that make up a source id (from {@link listKnowledgeSources}). */
export async function resolveSourceDocumentIds(
  sourceId: string,
  storeId?: string,
): Promise<string[]> {
  const sid = storeId ?? (await resolveDashboardStore());
  if (sourceId.startsWith('web:')) {
    const rows = await prisma.document.findMany({
      where: { storeId: sid, websiteSourceId: sourceId.slice(4) },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }
  if (sourceId.startsWith('file:')) {
    const file = await prisma.uploadedFile.findFirst({
      where: { storeId: sid, id: sourceId.slice(5) },
      select: { documentId: true },
    });
    return file?.documentId ? [file.documentId] : [];
  }
  if (sourceId === 'shopify') {
    const rows = await prisma.document.findMany({
      where: { storeId: sid, source: { in: [...SHOPIFY_SOURCES] } },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }
  if (sourceId === 'manual') {
    const rows = await prisma.document.findMany({
      where: { storeId: sid, source: { notIn: [...SHOPIFY_SOURCES] }, websiteSourceId: null },
      select: { id: true, uploadedFile: { select: { id: true } } },
    });
    return rows.filter((r) => !r.uploadedFile).map((r) => r.id);
  }
  return [];
}

export interface KnowledgeDocumentView {
  id: string;
  url: string | null;
  title: string | null;
  description: string | null;
  status: DocumentStatus;
  wordCount: number;
  chunkCount: number;
  vectorCount: number;
  updatedAt: string;
}

export interface KnowledgeSourceDetail {
  source: KnowledgeSource;
  documents: KnowledgeDocumentView[];
}

/** A source plus the pages/documents it contains (for the detail view). */
export async function getKnowledgeSourceDetail(
  sourceId: string,
  storeId?: string,
): Promise<KnowledgeSourceDetail | null> {
  const sid = storeId ?? (await resolveDashboardStore());
  const sources = await listKnowledgeSources(sid);
  const source = sources.find((s) => s.id === sourceId);
  if (!source) return null;

  const docIds = await resolveSourceDocumentIds(sourceId, sid);
  const documents = await prisma.document.findMany({
    where: { id: { in: docIds } },
    orderBy: { wordCount: 'desc' },
    select: {
      id: true,
      url: true,
      title: true,
      description: true,
      status: true,
      wordCount: true,
      chunkCount: true,
      vectorCount: true,
      updatedAt: true,
    },
  });

  return {
    source,
    documents: documents.map((d) => ({
      id: d.id,
      url: d.url,
      title: d.title,
      description: d.description,
      status: d.status,
      wordCount: d.wordCount,
      chunkCount: d.chunkCount,
      vectorCount: d.vectorCount,
      updatedAt: d.updatedAt.toISOString(),
    })),
  };
}

export interface DocumentChunkView {
  id: string;
  chunkIndex: number;
  content: string;
  tokenEstimate: number;
  hasEmbedding: boolean;
}

/** The extracted chunks of a document, for content/embedding inspection. */
export async function getDocumentChunks(
  documentId: string,
  storeId?: string,
): Promise<DocumentChunkView[] | null> {
  const sid = storeId ?? (await resolveDashboardStore());
  const doc = await prisma.document.findFirst({
    where: { id: documentId, storeId: sid },
    select: { id: true },
  });
  if (!doc) return null;

  // `embedding` is an Unsupported pgvector column; check presence via raw SQL.
  const rows = await prisma.$queryRawUnsafe<
    {
      id: string;
      chunkIndex: number;
      content: string;
      tokenEstimate: number;
      hasEmbedding: boolean;
    }[]
  >(
    `SELECT id, "chunkIndex", content, "tokenEstimate", (embedding IS NOT NULL) AS "hasEmbedding"
     FROM document_chunks WHERE "documentId" = $1 ORDER BY "chunkIndex" ASC`,
    documentId,
  );
  return rows.map((r) => ({
    id: r.id,
    chunkIndex: r.chunkIndex,
    content: r.content,
    tokenEstimate: r.tokenEstimate,
    hasEmbedding: r.hasEmbedding,
  }));
}

/** Concatenated extracted text of a whole source, for download. */
export async function getSourceExtractedText(
  sourceId: string,
  storeId?: string,
): Promise<string | null> {
  const sid = storeId ?? (await resolveDashboardStore());
  const docIds = await resolveSourceDocumentIds(sourceId, sid);
  if (docIds.length === 0) return null;
  const docs = await prisma.document.findMany({
    where: { id: { in: docIds } },
    orderBy: { wordCount: 'desc' },
    select: { title: true, url: true, contentText: true },
  });
  return docs
    .map(
      (d) =>
        `# ${d.title ?? d.url ?? 'Document'}\n${d.url ? `${d.url}\n` : ''}\n${d.contentText ?? ''}`,
    )
    .join('\n\n---\n\n');
}

/** Delete a knowledge source and all its documents/chunks/vectors. */
export async function deleteKnowledgeSource(sourceId: string, storeId?: string): Promise<boolean> {
  const sid = storeId ?? (await resolveDashboardStore());
  if (sourceId.startsWith('web:')) return deleteWebsiteSource(sourceId.slice(4), sid);
  if (sourceId.startsWith('file:')) return deleteUpload(sourceId.slice(5), sid);

  const docIds = await resolveSourceDocumentIds(sourceId, sid);
  if (docIds.length === 0) return false;
  await prisma.document.deleteMany({ where: { storeId: sid, id: { in: docIds } } });
  return true;
}

/** Re-index a source: re-chunk + re-embed every document it contains. */
export async function reindexKnowledgeSource(sourceId: string, storeId?: string): Promise<number> {
  const sid = storeId ?? (await resolveDashboardStore());
  const docIds = await resolveSourceDocumentIds(sourceId, sid);
  for (const id of docIds) enqueueReindexDocument(id);
  return docIds.length;
}
