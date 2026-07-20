import {
  deleteWebsiteSource,
  getWebsiteSourceStatus,
  reindexWebsiteSource,
} from '@chatbot-pro/core/website';

import { guard, handleApiError } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ sourceId: string }> };

/** Live status of a website source (registry + DB + indexing progress). */
export async function GET(_request: Request, { params }: Ctx): Promise<Response> {
  const { sourceId } = await params;
  try {
    const status = await getWebsiteSourceStatus(sourceId);
    if (!status) return Response.json({ error: 'Not found.' }, { status: 404 });
    return Response.json(status);
  } catch (error) {
    return handleApiError(error, { route: 'knowledge-base/website/[sourceId]' });
  }
}

/** Re-fetch + re-index a website source. Requires `knowledge:manage`. */
export async function POST(_request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('knowledge:manage', { route: 'knowledge-base/website/[sourceId]' });
  if (denied) return denied;
  const { sourceId } = await params;
  try {
    const ok = await reindexWebsiteSource(sourceId);
    return Response.json({ ok }, { status: ok ? 202 : 404 });
  } catch (error) {
    return handleApiError(error, { route: 'knowledge-base/website/[sourceId]' });
  }
}

/** Delete a website source and all of its documents. Requires `knowledge:manage`. */
export async function DELETE(_request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('knowledge:manage', { route: 'knowledge-base/website/[sourceId]' });
  if (denied) return denied;
  const { sourceId } = await params;
  try {
    const ok = await deleteWebsiteSource(sourceId);
    return Response.json({ ok }, { status: ok ? 200 : 404 });
  } catch (error) {
    return handleApiError(error, { route: 'knowledge-base/website/[sourceId]' });
  }
}
