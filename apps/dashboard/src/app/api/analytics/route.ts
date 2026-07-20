import { getAnalyticsOverview, type Granularity } from '@chatbot-pro/core/analytics';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const GRANULARITIES = new Set<Granularity>(['day', 'week', 'month']);

function parseParams(url: string): { rangeDays: number; granularity?: Granularity } {
  const params = new URL(url).searchParams;
  const raw = Number(params.get('days'));
  const rangeDays = Number.isFinite(raw) ? Math.max(1, Math.min(365, Math.trunc(raw))) : 30;
  const g = params.get('granularity');
  return {
    rangeDays,
    ...(g && GRANULARITIES.has(g as Granularity) ? { granularity: g as Granularity } : {}),
  };
}

/** Full analytics overview for the dashboard store. `?days=&granularity=`. */
export async function GET(request: Request): Promise<Response> {
  try {
    const overview = await getAnalyticsOverview(undefined, parseParams(request.url));
    return Response.json(overview);
  } catch (error) {
    reportRouteError('analytics', error, request);
    return Response.json({ error: 'Failed to load analytics.' }, { status: 500 });
  }
}
