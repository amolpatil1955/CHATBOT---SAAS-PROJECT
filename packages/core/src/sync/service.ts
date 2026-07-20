import { prisma, SyncStatus } from '@chatbot-pro/database';
import { createLogger } from '@chatbot-pro/shared/logger';

import { enqueueDeleteDocument, enqueueProcessDocument, getIndexingProgressFor } from '../indexing';
import { resolveDashboardStore } from '../store';

import { findSyncedDocument, syncResourceDocument } from './document-mapper';
import { resolveCatalogSource } from './resolve';

import type { IndexingProgress } from '../indexing/progress';
import type {
  CatalogSyncOptions,
  ShopifyResource,
  ShopifyResourceType,
} from '@chatbot-pro/shopify/sync';

const ALL_TYPES: ShopifyResourceType[] = ['PRODUCT', 'COLLECTION', 'PAGE', 'ARTICLE', 'POLICY'];
const PROGRESS_EVERY = 5;

export interface StartSyncInput {
  storeId?: string;
  types?: ShopifyResourceType[];
  incremental?: boolean;
  trigger?: string;
}

export interface ShopifySyncStatusView {
  jobId: string;
  status: SyncStatus;
  trigger: string;
  incremental: boolean;
  since: string | null;
  resourceTypes: string[];
  resourcesSynced: number;
  resourcesCreated: number;
  resourcesUpdated: number;
  resourcesDeleted: number;
  resourcesFailed: number;
  currentResource: string | null;
  error: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  indexing: IndexingProgress | null;
}

const globalForSync = globalThis as unknown as { __shopifySyncTasks?: Set<Promise<void>> };
function trackTask(task: Promise<void>): void {
  const set = (globalForSync.__shopifySyncTasks ??= new Set());
  set.add(task);
  void task.finally(() => set.delete(task));
}

/** Validate + enqueue a catalog sync, running it in the background. */
export async function startShopifySync(input: StartSyncInput = {}): Promise<{ jobId: string }> {
  const storeId = input.storeId ?? (await resolveDashboardStore());
  const types = input.types && input.types.length > 0 ? input.types : ALL_TYPES;
  const incremental = input.incremental ?? false;

  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { lastShopifySyncAt: true },
  });
  const since = incremental ? (store?.lastShopifySyncAt ?? null) : null;

  const job = await prisma.shopifySyncJob.create({
    data: {
      storeId,
      status: SyncStatus.QUEUED,
      trigger: input.trigger ?? 'manual',
      resourceTypes: types,
      incremental,
      since,
    },
    select: { id: true },
  });

  trackTask(
    runSync(job.id, storeId, {
      types,
      updatedSince: since ? since.toISOString() : null,
    }).catch(() => {
      /* errors are handled + persisted inside runSync */
    }),
  );

  return { jobId: job.id };
}

async function runSync(jobId: string, storeId: string, options: CatalogSyncOptions): Promise<void> {
  const logger = createLogger({ level: 'info', bindings: { service: 'shopify-sync', jobId } });

  await prisma.shopifySyncJob
    .update({ where: { id: jobId }, data: { status: SyncStatus.RUNNING, startedAt: new Date() } })
    .catch((error: unknown) => logger.warn('Failed to mark sync running', { error }));

  let synced = 0;
  let created = 0;
  let updated = 0;
  let failed = 0;
  const changedDocumentIds: string[] = [];

  try {
    const { source, live } = await resolveCatalogSource(storeId);
    logger.info('Sync source resolved', { source: source.name, live });

    for await (const resource of source.list(options)) {
      try {
        const result = await syncResourceDocument(storeId, jobId, resource);
        synced += 1;
        if (result.created) created += 1;
        else if (result.changed) updated += 1;
        if (result.changed) changedDocumentIds.push(result.documentId);
      } catch (error) {
        failed += 1;
        logger.warn('Resource sync failed', { resource: resource.externalId, error });
      }

      if (synced % PROGRESS_EVERY === 0) {
        await prisma.shopifySyncJob
          .update({
            where: { id: jobId },
            data: {
              resourcesSynced: synced,
              resourcesCreated: created,
              resourcesUpdated: updated,
              resourcesFailed: failed,
              currentResource: resource.title,
            },
          })
          .catch(() => {});
      }
    }

    await prisma.shopifySyncJob.update({
      where: { id: jobId },
      data: {
        status: SyncStatus.COMPLETED,
        finishedAt: new Date(),
        resourcesSynced: synced,
        resourcesCreated: created,
        resourcesUpdated: updated,
        resourcesFailed: failed,
        currentResource: null,
        error: null,
      },
    });
    await prisma.store
      .update({
        where: { id: storeId },
        data: { lastShopifySyncAt: new Date(), onboardingProductsSynced: true },
      })
      .catch(() => {});

    for (const documentId of changedDocumentIds) enqueueProcessDocument(documentId);
    logger.info('Sync completed', {
      synced,
      created,
      updated,
      failed,
      indexed: changedDocumentIds.length,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await prisma.shopifySyncJob
      .update({
        where: { id: jobId },
        data: {
          status: SyncStatus.FAILED,
          finishedAt: new Date(),
          error: message,
          currentResource: null,
        },
      })
      .catch(() => {});
    logger.error('Sync failed', { error });
  }
}

function viewFromRow(row: {
  id: string;
  status: SyncStatus;
  trigger: string;
  incremental: boolean;
  since: Date | null;
  resourceTypes: string[];
  resourcesSynced: number;
  resourcesCreated: number;
  resourcesUpdated: number;
  resourcesDeleted: number;
  resourcesFailed: number;
  currentResource: string | null;
  error: string | null;
  startedAt: Date | null;
  finishedAt: Date | null;
  createdAt: Date;
}): ShopifySyncStatusView {
  return {
    jobId: row.id,
    status: row.status,
    trigger: row.trigger,
    incremental: row.incremental,
    since: row.since ? row.since.toISOString() : null,
    resourceTypes: row.resourceTypes,
    resourcesSynced: row.resourcesSynced,
    resourcesCreated: row.resourcesCreated,
    resourcesUpdated: row.resourcesUpdated,
    resourcesDeleted: row.resourcesDeleted,
    resourcesFailed: row.resourcesFailed,
    currentResource: row.currentResource,
    error: row.error,
    startedAt: row.startedAt ? row.startedAt.toISOString() : null,
    finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    indexing: null,
  };
}

/** Live status of a sync (with indexing progress attached). */
export async function getShopifySyncStatus(jobId: string): Promise<ShopifySyncStatusView | null> {
  const row = await prisma.shopifySyncJob.findUnique({ where: { id: jobId } });
  if (!row) return null;
  const view = viewFromRow(row);
  view.indexing = await getIndexingProgressFor({ syncJobId: jobId });
  return view;
}

/** Recent sync jobs for a store (history). */
export async function listShopifySyncJobs(
  storeId?: string,
  limit = 20,
): Promise<ShopifySyncStatusView[]> {
  const resolvedStoreId = storeId ?? (await resolveDashboardStore());
  const rows = await prisma.shopifySyncJob.findMany({
    where: { storeId: resolvedStoreId },
    orderBy: { createdAt: 'desc' },
    take: Math.min(limit, 100),
  });
  return rows.map(viewFromRow);
}

/** Upsert + index a single resource (webhook-driven). */
export async function syncResourceNow(storeId: string, resource: ShopifyResource): Promise<void> {
  const job = await prisma.shopifySyncJob.create({
    data: {
      storeId,
      status: SyncStatus.RUNNING,
      trigger: 'webhook',
      resourceTypes: [resource.type],
      startedAt: new Date(),
    },
    select: { id: true },
  });
  try {
    const result = await syncResourceDocument(storeId, job.id, resource);
    if (result.changed) enqueueProcessDocument(result.documentId);
    await prisma.shopifySyncJob.update({
      where: { id: job.id },
      data: {
        status: SyncStatus.COMPLETED,
        finishedAt: new Date(),
        resourcesSynced: 1,
        resourcesCreated: result.created ? 1 : 0,
        resourcesUpdated: !result.created && result.changed ? 1 : 0,
      },
    });
  } catch (error) {
    await prisma.shopifySyncJob
      .update({
        where: { id: job.id },
        data: {
          status: SyncStatus.FAILED,
          finishedAt: new Date(),
          resourcesFailed: 1,
          error: error instanceof Error ? error.message : String(error),
        },
      })
      .catch(() => {});
    throw error;
  }
}

/** Resolve a store id from a Shopify shop domain (webhook routing). */
export async function resolveStoreByShopDomain(shop: string): Promise<string | null> {
  const store = await prisma.store.findUnique({
    where: { shopifyDomain: shop },
    select: { id: true },
  });
  return store?.id ?? null;
}

/** Delete a synced resource's document (webhook-driven). Returns true if found. */
export async function deleteResourceNow(storeId: string, externalId: string): Promise<boolean> {
  const documentId = await findSyncedDocument(storeId, externalId);
  if (!documentId) return false;
  enqueueDeleteDocument(documentId);
  await prisma.shopifySyncJob.create({
    data: {
      storeId,
      status: SyncStatus.COMPLETED,
      trigger: 'webhook',
      startedAt: new Date(),
      finishedAt: new Date(),
      resourcesDeleted: 1,
    },
  });
  return true;
}
