import { createHash } from 'node:crypto';

import { DocumentSource, DocumentStatus, prisma } from '@chatbot-pro/database';

import type { ShopifyResource, ShopifyResourceType } from '@chatbot-pro/shopify/sync';

const SOURCE_MAP: Record<ShopifyResourceType, DocumentSource> = {
  PRODUCT: DocumentSource.SHOPIFY_PRODUCT,
  COLLECTION: DocumentSource.SHOPIFY_COLLECTION,
  PAGE: DocumentSource.SHOPIFY_PAGE,
  ARTICLE: DocumentSource.SHOPIFY_ARTICLE,
  POLICY: DocumentSource.SHOPIFY_POLICY,
};

export interface UpsertResult {
  documentId: string;
  created: boolean;
  /** True when the content changed (or is new) and re-indexing is required. */
  changed: boolean;
}

/**
 * Upsert a Shopify resource into a knowledge-base Document (keyed by
 * `(storeId, externalId)`). Content-hash short-circuits unchanged resources —
 * only the sync-job link is refreshed — so incremental syncs skip re-indexing
 * anything that hasn't changed.
 */
export async function syncResourceDocument(
  storeId: string,
  syncJobId: string,
  resource: ShopifyResource,
): Promise<UpsertResult> {
  const contentMarkdown = resource.bodyMarkdown;
  const contentHash = createHash('sha256').update(contentMarkdown).digest('hex');
  const wordCount = contentMarkdown.split(/\s+/).filter(Boolean).length;
  const source = SOURCE_MAP[resource.type];

  const existing = await prisma.document.findUnique({
    where: { storeId_externalId: { storeId, externalId: resource.externalId } },
    select: { id: true, contentHash: true },
  });

  if (existing && existing.contentHash === contentHash) {
    await prisma.document.update({ where: { id: existing.id }, data: { syncJobId } });
    return { documentId: existing.id, created: false, changed: false };
  }

  const common = {
    source,
    title: resource.title,
    url: resource.url,
    status: DocumentStatus.PENDING,
    contentMarkdown,
    contentText: contentMarkdown,
    wordCount,
    contentHash,
    indexedAt: null,
    processingError: null,
  };

  const document = await prisma.document.upsert({
    where: { storeId_externalId: { storeId, externalId: resource.externalId } },
    create: {
      store: { connect: { id: storeId } },
      externalId: resource.externalId,
      syncJob: { connect: { id: syncJobId } },
      ...common,
    },
    update: {
      syncJob: { connect: { id: syncJobId } },
      ...common,
    },
    select: { id: true },
  });

  return { documentId: document.id, created: !existing, changed: true };
}

/** Look up a synced document by its Shopify external id (for deletes). */
export async function findSyncedDocument(
  storeId: string,
  externalId: string,
): Promise<string | null> {
  const document = await prisma.document.findUnique({
    where: { storeId_externalId: { storeId, externalId } },
    select: { id: true },
  });
  return document?.id ?? null;
}
