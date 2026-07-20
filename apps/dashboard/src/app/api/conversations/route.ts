import {
  getConversationStats,
  listConversationTags,
  listConversationsInbox,
} from '@chatbot-pro/core/conversations';
import { NextResponse } from 'next/server';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The conversation inbox: `?state=&q=&tag=&filter=unread`. */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const state = url.searchParams.get('state');
  const query = url.searchParams.get('q') ?? undefined;
  const tag = url.searchParams.get('tag') ?? undefined;
  const unreadOnly = url.searchParams.get('filter') === 'unread';

  try {
    const [conversations, stats, tags] = await Promise.all([
      listConversationsInbox({
        ...(state === 'ARCHIVED' || state === 'ACTIVE' ? { state } : {}),
        ...(query ? { query } : {}),
        ...(tag ? { tag } : {}),
        unreadOnly,
      }),
      getConversationStats(),
      listConversationTags(),
    ]);
    return NextResponse.json({ conversations, stats, tags });
  } catch (error) {
    reportRouteError('conversations', error, request);
    return NextResponse.json({ error: 'Failed to load conversations.' }, { status: 500 });
  }
}
