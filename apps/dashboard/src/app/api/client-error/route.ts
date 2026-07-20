import { captureError } from '@chatbot-pro/shared/observability';

import { enforceRateLimit } from '@/server/rate-limit';
import { getClientIp } from '@/server/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Sink for client-side (browser) errors reported by the React error boundaries.
 * Routes them through the same `captureError` pipeline as server errors so
 * `errors_total` and the error sink see the whole picture. Rate-limited and
 * size-bounded; always 204 so a failing beacon never cascades in the UI.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    enforceRateLimit(`client-error:${getClientIp(request)}`, { limit: 30, windowMs: 60_000 });

    const raw = await request.text();
    if (raw.length > 8_192) {
      return new Response(null, { status: 204 });
    }
    const report = JSON.parse(raw) as {
      message?: unknown;
      digest?: unknown;
      stack?: unknown;
      url?: unknown;
    };

    captureError(new Error(typeof report.message === 'string' ? report.message : 'Client error'), {
      source: 'client',
      digest: typeof report.digest === 'string' ? report.digest : undefined,
      url: typeof report.url === 'string' ? report.url.slice(0, 512) : undefined,
      stack: typeof report.stack === 'string' ? report.stack.slice(0, 4_096) : undefined,
    });
  } catch {
    // Ignore malformed/oversized/throttled beacons.
  }
  return new Response(null, { status: 204 });
}
