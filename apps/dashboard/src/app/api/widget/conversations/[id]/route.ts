import { conversationRepository } from '@chatbot-pro/conversation';
import { getWidgetByPublicKey } from '@chatbot-pro/core/widget';

import { corsJson, preflight } from '@/lib/cors';
import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

export function OPTIONS(): Response {
  return preflight();
}

/** Widget conversation history (for reconnect). `?key=cbp_pub_…`. */
export async function GET(request: Request, { params }: Ctx): Promise<Response> {
  const { id } = await params;
  const key = new URL(request.url).searchParams.get('key');
  if (!key) return corsJson({ error: 'Missing widget key.' }, { status: 400 });

  try {
    const resolved = await getWidgetByPublicKey(key);
    if (!resolved) return corsJson({ error: 'Unknown widget key.' }, { status: 404 });

    const conversation = await conversationRepository.get(id, resolved.storeId);
    if (!conversation) return corsJson({ error: 'Conversation not found.' }, { status: 404 });

    const messages = await conversationRepository.getMessages(id, { order: 'asc' });
    return corsJson({
      conversationId: id,
      messages: messages
        .filter((message) => message.role !== 'SYSTEM')
        .map((message) => ({
          id: message.id,
          role: message.role === 'USER' ? 'user' : 'assistant',
          content: message.content,
          citations: message.citations ?? [],
          createdAt: message.createdAt,
        })),
    });
  } catch (error) {
    reportRouteError('widget/conversations/:id', error, request);
    return corsJson({ error: 'Failed to load conversation.' }, { status: 500 });
  }
}
