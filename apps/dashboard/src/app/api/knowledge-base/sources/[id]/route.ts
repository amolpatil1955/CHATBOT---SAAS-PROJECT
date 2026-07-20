import {
  deleteKnowledgeSource,
  getKnowledgeSourceDetail,
  reindexKnowledgeSource,
} from '@chatbot-pro/core/knowledge';
import { NextResponse } from 'next/server';

import { guard, handleApiError } from '@/server/api';
import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Source detail: the pages/documents it contains + real stats. */
export async function GET(request: Request, { params }: Ctx): Promise<Response> {
  const { id } = await params;
  try {
    const detail = await getKnowledgeSourceDetail(decodeURIComponent(id));
    if (!detail) return NextResponse.json({ error: 'Source not found.' }, { status: 404 });
    return NextResponse.json(detail);
  } catch (error) {
    reportRouteError('knowledge-base/sources/:id', error, request);
    return NextResponse.json({ error: 'Failed to load source.' }, { status: 500 });
  }
}

/** Re-index a source. Requires `knowledge:manage`. */
export async function POST(_request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('knowledge:manage', {
    route: 'knowledge-base/sources/:id',
    op: 'reindex',
  });
  if (denied) return denied;
  const { id } = await params;
  try {
    const documents = await reindexKnowledgeSource(decodeURIComponent(id));
    return NextResponse.json({ ok: true, documents });
  } catch (error) {
    return handleApiError(error, { route: 'knowledge-base/sources/:id', op: 'reindex' });
  }
}

/** Delete a source (documents + chunks + vectors). Requires `knowledge:manage`. */
export async function DELETE(_request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('knowledge:manage', {
    route: 'knowledge-base/sources/:id',
    op: 'delete',
  });
  if (denied) return denied;
  const { id } = await params;
  try {
    const ok = await deleteKnowledgeSource(decodeURIComponent(id));
    if (!ok) return NextResponse.json({ error: 'Source not found.' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, { route: 'knowledge-base/sources/:id', op: 'delete' });
  }
}
