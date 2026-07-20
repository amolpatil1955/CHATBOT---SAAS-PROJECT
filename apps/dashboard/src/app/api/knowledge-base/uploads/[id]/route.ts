import { deleteUpload, reindexUpload } from '@chatbot-pro/core/uploads';

import { guard, handleApiError } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Re-index an uploaded file's document. Requires `knowledge:manage`. */
export async function POST(_request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('knowledge:manage', {
    route: 'knowledge-base/uploads/:id',
    op: 'reindex',
  });
  if (denied) return denied;

  const { id } = await params;
  try {
    const ok = await reindexUpload(id);
    if (!ok) return Response.json({ error: 'File not found or not indexable.' }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    return handleApiError(error, { route: 'knowledge-base/uploads/:id', op: 'reindex' });
  }
}

/** Delete an uploaded file (bytes, document, chunks). Requires `knowledge:manage`. */
export async function DELETE(_request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('knowledge:manage', {
    route: 'knowledge-base/uploads/:id',
    op: 'delete',
  });
  if (denied) return denied;

  const { id } = await params;
  try {
    const ok = await deleteUpload(id);
    if (!ok) return Response.json({ error: 'File not found.' }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    return handleApiError(error, { route: 'knowledge-base/uploads/:id', op: 'delete' });
  }
}
