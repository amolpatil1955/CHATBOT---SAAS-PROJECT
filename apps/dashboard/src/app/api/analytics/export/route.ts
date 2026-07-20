import {
  analyticsToCsv,
  getAnalyticsOverview,
  type Granularity,
} from '@chatbot-pro/core/analytics';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const GRANULARITIES = new Set<Granularity>(['day', 'week', 'month']);

/** Export analytics as CSV (`?format=csv`, time series) or JSON (full overview). */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const format = params.get('format') === 'csv' ? 'csv' : 'json';
  const raw = Number(params.get('days'));
  const rangeDays = Number.isFinite(raw) ? Math.max(1, Math.min(365, Math.trunc(raw))) : 30;
  const g = params.get('granularity');
  const granularity = g && GRANULARITIES.has(g as Granularity) ? (g as Granularity) : undefined;

  try {
    const overview = await getAnalyticsOverview(undefined, {
      rangeDays,
      ...(granularity ? { granularity } : {}),
    });
    const stamp = new Date().toISOString().slice(0, 10);

    if (format === 'csv') {
      return new Response(analyticsToCsv(overview), {
        headers: {
          'content-type': 'text/csv; charset=utf-8',
          'content-disposition': `attachment; filename="analytics-${stamp}.csv"`,
        },
      });
    }
    return new Response(JSON.stringify(overview, null, 2), {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'content-disposition': `attachment; filename="analytics-${stamp}.json"`,
      },
    });
  } catch (error) {
    reportRouteError('analytics/export', error, request);
    return Response.json({ error: 'Failed to export analytics.' }, { status: 500 });
  }
}
