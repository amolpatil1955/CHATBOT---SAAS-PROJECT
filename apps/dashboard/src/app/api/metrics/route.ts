import { timingSafeEqual } from 'node:crypto';

import { metricsSnapshot, renderPrometheus } from '@chatbot-pro/shared/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Constant-time string comparison that tolerates unequal lengths. */
function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Metrics endpoint. JSON by default, or Prometheus text with `?format=prometheus`.
 * Gated by `METRICS_TOKEN` (Bearer) so it isn't publicly scrapeable — when the
 * token is unset the endpoint is open (dev only; a boot warning fires in prod).
 */
export function GET(request: Request): Response {
  const token = process.env.METRICS_TOKEN;
  if (token) {
    const auth = request.headers.get('authorization') ?? '';
    if (!safeEqual(auth, `Bearer ${token}`)) {
      return new Response('Unauthorized', { status: 401 });
    }
  }

  if (new URL(request.url).searchParams.get('format') === 'prometheus') {
    return new Response(renderPrometheus(), {
      headers: {
        'content-type': 'text/plain; version=0.0.4; charset=utf-8',
        'cache-control': 'no-store',
      },
    });
  }
  return Response.json(metricsSnapshot(), { headers: { 'cache-control': 'no-store' } });
}
