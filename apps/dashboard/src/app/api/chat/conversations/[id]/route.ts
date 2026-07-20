import { conversationRepository } from '@chatbot-pro/conversation';
import { resolveDashboardStore } from '@chatbot-pro/core/store';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Message-history page size cap so a very long conversation can't return an unbounded payload. */
const MAX_MESSAGES = 500;

/** Fetch a conversation and its recent message history (capped, chronological). */
export async function GET(_request: Request, { params }: Ctx): Promise<Response> {
  const { id } = await params;
  try {
    const storeId = await resolveDashboardStore();
    const conversation = await conversationRepository.get(id, storeId);
    if (!conversation) {
      return Response.json({ error: 'Conversation not found.' }, { status: 404 });
    }
    // Fetch the most recent page, then present oldest→newest.
    const recent = await conversationRepository.getMessages(id, {
      order: 'desc',
      limit: MAX_MESSAGES,
    });
    const messages = recent.reverse();
    const truncated = messages.length >= MAX_MESSAGES;
    return Response.json({ conversation, messages, truncated });
  } catch (error) {
    reportRouteError('chat/conversations/:id', error);
    return Response.json({ error: 'Failed to load conversation.' }, { status: 500 });
  }
}

/** Update a conversation: rename, archive/restore, or clear its messages. */
export async function PATCH(request: Request, { params }: Ctx): Promise<Response> {
  const { id } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }
  const source = (body ?? {}) as Record<string, unknown>;

  try {
    const storeId = await resolveDashboardStore();
    const conversation = await conversationRepository.get(id, storeId);
    if (!conversation) {
      return Response.json({ error: 'Conversation not found.' }, { status: 404 });
    }

    if (typeof source.title === 'string' && source.title.trim() !== '') {
      await conversationRepository.updateTitle(id, source.title.slice(0, 120));
    }
    if (source.state === 'ARCHIVED' || source.state === 'ACTIVE') {
      await conversationRepository.setState(id, source.state);
    }
    if (source.action === 'clear') {
      await conversationRepository.clearMessages(id);
    }

    const updated = await conversationRepository.get(id, storeId);
    return Response.json({ conversation: updated });
  } catch (error) {
    reportRouteError('chat/conversations/:id', error, request);
    return Response.json({ error: 'Failed to update conversation.' }, { status: 500 });
  }
}

/** Delete a conversation and its messages. */
export async function DELETE(_request: Request, { params }: Ctx): Promise<Response> {
  const { id } = await params;
  try {
    const storeId = await resolveDashboardStore();
    const conversation = await conversationRepository.get(id, storeId);
    if (!conversation) {
      return Response.json({ error: 'Conversation not found.' }, { status: 404 });
    }
    await conversationRepository.delete(id);
    return Response.json({ ok: true });
  } catch (error) {
    reportRouteError('chat/conversations/:id', error);
    return Response.json({ error: 'Failed to delete conversation.' }, { status: 500 });
  }
}
