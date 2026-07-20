import { conversationRepository } from '@chatbot-pro/conversation';
import { resolveDashboardStore } from '@chatbot-pro/core/store';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** List conversations, or search them when `?q=` is provided. */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const query = url.searchParams.get('q')?.trim();
  const state = url.searchParams.get('state');

  try {
    const storeId = await resolveDashboardStore();

    if (query) {
      const results = await conversationRepository.search(storeId, query, 30);
      return Response.json({ results });
    }

    const conversations = await conversationRepository.list({
      storeId,
      ...(state === 'ARCHIVED' || state === 'ACTIVE' ? { state } : {}),
      limit: 100,
    });
    return Response.json({ conversations });
  } catch (error) {
    reportRouteError('chat/conversations', error, request);
    return Response.json({ error: 'Failed to load conversations.' }, { status: 500 });
  }
}

/** Create a new (empty) conversation. */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const source = (body ?? {}) as Record<string, unknown>;

  try {
    const storeId = await resolveDashboardStore();
    const conversation = await conversationRepository.create({
      storeId,
      ...(typeof source.title === 'string' ? { title: source.title.slice(0, 120) } : {}),
      ...(typeof source.model === 'string' ? { model: source.model } : {}),
    });
    return Response.json({ conversation }, { status: 201 });
  } catch (error) {
    reportRouteError('chat/conversations', error, request);
    return Response.json({ error: 'Failed to create conversation.' }, { status: 500 });
  }
}
