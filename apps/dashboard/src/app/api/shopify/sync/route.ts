import {
  getShopifySyncStatus,
  listShopifySyncJobs,
  startShopifySync,
  type StartSyncInput,
} from '@chatbot-pro/core/sync';

import { guard, handleApiError } from '@/server/api';
import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RESOURCE_TYPES = new Set(['PRODUCT', 'COLLECTION', 'PAGE', 'ARTICLE', 'POLICY']);

/** Poll a job's status (`?jobId=`) or list recent syncs (history). */
export async function GET(request: Request): Promise<Response> {
  const jobId = new URL(request.url).searchParams.get('jobId');
  try {
    if (jobId) {
      const status = await getShopifySyncStatus(jobId);
      if (!status) return Response.json({ error: 'Sync job not found.' }, { status: 404 });
      return Response.json(status);
    }
    const jobs = await listShopifySyncJobs(undefined, 20);
    return Response.json({ jobs });
  } catch (error) {
    reportRouteError('shopify/sync', error, request);
    return Response.json({ error: 'Failed to load sync state.' }, { status: 500 });
  }
}

/** Start a catalog sync. Body: `{ types?, incremental? }`. Requires `knowledge:manage`. */
export async function POST(request: Request): Promise<Response> {
  const denied = await guard('knowledge:manage', { route: 'shopify/sync' });
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const source = (body ?? {}) as Record<string, unknown>;

  const input: StartSyncInput = { trigger: 'manual' };
  if (typeof source.incremental === 'boolean') input.incremental = source.incremental;
  if (Array.isArray(source.types)) {
    const types = source.types.filter(
      (type): type is 'PRODUCT' | 'COLLECTION' | 'PAGE' | 'ARTICLE' | 'POLICY' =>
        typeof type === 'string' && RESOURCE_TYPES.has(type),
    );
    if (types.length > 0) input.types = types;
  }

  try {
    const { jobId } = await startShopifySync(input);
    return Response.json({ jobId }, { status: 202 });
  } catch (error) {
    return handleApiError(error, { route: 'shopify/sync', op: 'start' });
  }
}
