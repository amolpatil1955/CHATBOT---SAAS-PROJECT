import { listKnowledgeSources } from '@chatbot-pro/core/knowledge';
import { NextResponse } from 'next/server';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** All knowledge sources (websites, files, catalog) with real indexing stats. */
export async function GET(request: Request): Promise<Response> {
  try {
    const sources = await listKnowledgeSources();
    return NextResponse.json({ sources });
  } catch (error) {
    reportRouteError('knowledge-base/sources', error, request);
    return NextResponse.json({ error: 'Failed to load knowledge sources.' }, { status: 500 });
  }
}
