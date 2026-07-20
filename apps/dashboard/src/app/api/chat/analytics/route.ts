import { getChatAnalytics } from '@chatbot-pro/agent';
import { resolveDashboardStore } from '@chatbot-pro/core/store';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Aggregate chat analytics for the dashboard store over `?days=` (default 30). */
export async function GET(request: Request): Promise<Response> {
  const raw = Number(new URL(request.url).searchParams.get('days'));
  const days = Number.isFinite(raw) ? Math.max(1, Math.min(90, Math.trunc(raw))) : 30;

  try {
    const storeId = await resolveDashboardStore();
    const analytics = await getChatAnalytics(storeId, days);
    return Response.json(analytics);
  } catch (error) {
    reportRouteError('chat/analytics', error, request);
    return Response.json({ error: 'Failed to load analytics.' }, { status: 500 });
  }
}
