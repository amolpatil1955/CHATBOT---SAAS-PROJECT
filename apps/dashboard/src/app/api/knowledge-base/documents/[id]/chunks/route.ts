import { getDocumentChunks } from '@chatbot-pro/core/knowledge';
import { NextResponse } from 'next/server';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** The extracted chunks of a document (content + embedding presence). */
export async function GET(request: Request, { params }: Ctx): Promise<Response> {
  const { id } = await params;
  try {
    const chunks = await getDocumentChunks(id);
    if (chunks === null)
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    return NextResponse.json({ chunks });
  } catch (error) {
    reportRouteError('knowledge-base/documents/:id/chunks', error, request);
    return NextResponse.json({ error: 'Failed to load chunks.' }, { status: 500 });
  }
}
