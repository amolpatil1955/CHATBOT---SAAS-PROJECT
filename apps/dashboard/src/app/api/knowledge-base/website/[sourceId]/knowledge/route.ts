import { getWebsiteKnowledge } from '@chatbot-pro/core/website';

import { handleApiError } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ sourceId: string }> };

/** The organized knowledge profile (sections) for a website source. */
export async function GET(_request: Request, { params }: Ctx): Promise<Response> {
  const { sourceId } = await params;
  try {
    const knowledge = await getWebsiteKnowledge(sourceId);
    if (!knowledge) return Response.json({ error: 'Not found.' }, { status: 404 });
    return Response.json({ knowledge });
  } catch (error) {
    return handleApiError(error, { route: 'knowledge-base/website/[sourceId]/knowledge' });
  }
}
