import { getSourceExtractedText } from '@chatbot-pro/core/knowledge';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Download the concatenated extracted text of a source as a .txt file. */
export async function GET(request: Request, { params }: Ctx): Promise<Response> {
  const { id } = await params;
  try {
    const text = await getSourceExtractedText(decodeURIComponent(id));
    if (text === null) {
      return new Response('No extracted content for this source.', { status: 404 });
    }
    return new Response(text, {
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'content-disposition': `attachment; filename="knowledge-${id.replace(/[^\w.-]/g, '_')}.txt"`,
      },
    });
  } catch (error) {
    reportRouteError('knowledge-base/sources/:id/text', error, request);
    return new Response('Failed to export text.', { status: 500 });
  }
}
