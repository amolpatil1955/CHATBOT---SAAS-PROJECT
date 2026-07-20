import {
  conversationRepository,
  conversationToJson,
  conversationToMarkdown,
} from '@chatbot-pro/conversation';
import { resolveDashboardStore } from '@chatbot-pro/core/store';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Export a conversation transcript as Markdown (`?format=md`) or JSON (`?format=json`). */
export async function GET(request: Request, { params }: Ctx): Promise<Response> {
  const { id } = await params;
  const format = new URL(request.url).searchParams.get('format') === 'json' ? 'json' : 'md';

  try {
    const storeId = await resolveDashboardStore();
    const conversation = await conversationRepository.get(id, storeId);
    if (!conversation) {
      return Response.json({ error: 'Conversation not found.' }, { status: 404 });
    }
    const messages = await conversationRepository.getMessages(id, { order: 'asc' });
    const slug = (conversation.title ?? 'conversation').replace(/[^a-z0-9]+/gi, '-').slice(0, 40);

    if (format === 'json') {
      return new Response(JSON.stringify(conversationToJson(conversation, messages), null, 2), {
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'content-disposition': `attachment; filename="${slug}.json"`,
        },
      });
    }

    return new Response(conversationToMarkdown(conversation, messages), {
      headers: {
        'content-type': 'text/markdown; charset=utf-8',
        'content-disposition': `attachment; filename="${slug}.md"`,
      },
    });
  } catch (error) {
    reportRouteError('chat/conversations/:id/export', error, request);
    return Response.json({ error: 'Failed to export conversation.' }, { status: 500 });
  }
}
