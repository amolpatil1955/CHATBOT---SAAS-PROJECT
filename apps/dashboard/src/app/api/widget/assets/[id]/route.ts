import { deleteWidgetAsset } from '@chatbot-pro/core/widget';

import { guard } from '@/server/api';
import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Delete an uploaded widget image. Requires `widget:manage`. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const denied = await guard('widget:manage', { route: 'widget/assets/[id]', op: 'delete' });
  if (denied) return denied;

  const { id } = await params;
  try {
    const removed = await deleteWidgetAsset(id);
    if (!removed) return Response.json({ error: 'Image not found.' }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    reportRouteError('widget/assets/[id]', error, request);
    return Response.json({ error: 'Failed to delete the image.' }, { status: 500 });
  }
}
