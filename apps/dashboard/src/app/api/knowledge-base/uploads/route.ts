import { listUploads } from '@chatbot-pro/core/uploads';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** List uploaded files with their indexing status. */
export async function GET(): Promise<Response> {
  try {
    const files = await listUploads();
    return Response.json({ files });
  } catch (error) {
    reportRouteError('knowledge-base/uploads', error);
    return Response.json({ error: 'Failed to load uploads.' }, { status: 500 });
  }
}
