import {
  addConversationNote,
  deleteConversation,
  deleteConversationNote,
  getConversationDetail,
  setConversationRead,
  setConversationState,
  setConversationTags,
} from '@chatbot-pro/core/conversations';
import { NextResponse } from 'next/server';

import { handleApiError } from '@/server/api';
import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Full conversation detail (messages + visitor + notes). Marks it read. */
export async function GET(request: Request, { params }: Ctx): Promise<Response> {
  const { id } = await params;
  try {
    const detail = await getConversationDetail(id);
    if (!detail) return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
    return NextResponse.json(detail);
  } catch (error) {
    reportRouteError('conversations/:id', error, request);
    return NextResponse.json({ error: 'Failed to load conversation.' }, { status: 500 });
  }
}

/** Mutate: `{ state?, read?, tags?, addNote?, deleteNoteId? }`. */
export async function PATCH(request: Request, { params }: Ctx): Promise<Response> {
  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid body.' }, { status: 400 });
  }

  try {
    if (body.state === 'ARCHIVED' || body.state === 'ACTIVE') {
      await setConversationState(id, body.state);
    }
    if (typeof body.read === 'boolean') await setConversationRead(id, body.read);
    if (Array.isArray(body.tags)) {
      await setConversationTags(
        id,
        body.tags.filter((t): t is string => typeof t === 'string'),
      );
    }
    if (typeof body.addNote === 'string' && body.addNote.trim()) {
      await addConversationNote(id, body.addNote.trim());
    }
    if (typeof body.deleteNoteId === 'string') {
      await deleteConversationNote(id, body.deleteNoteId);
    }

    const detail = await getConversationDetail(id);
    if (!detail) return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
    return NextResponse.json(detail);
  } catch (error) {
    return handleApiError(error, { route: 'conversations/:id', op: 'patch' });
  }
}

/** Delete a conversation and its messages. */
export async function DELETE(_request: Request, { params }: Ctx): Promise<Response> {
  const { id } = await params;
  try {
    const ok = await deleteConversation(id);
    if (!ok) return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, { route: 'conversations/:id', op: 'delete' });
  }
}
