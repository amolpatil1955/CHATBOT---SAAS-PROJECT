import { checkReadiness } from '@chatbot-pro/core/system';
import { APP_VERSION } from '@chatbot-pro/shared/constants';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Health probe. Two modes, selected by `?probe=`:
 *
 *   - `liveness`  — cheap, dependency-free. Answers "is the process up?" so an
 *                   orchestrator restarts a wedged pod without being tripped by a
 *                   transient database blip.
 *   - `readiness` (default) — checks hard dependencies (database) and returns 503
 *                   when one is down so load balancers stop routing to the instance.
 *
 * Intentionally does NOT embed the full metrics snapshot: `/api/metrics` is the
 * authenticated surface for that. This endpoint only exposes coarse status.
 */
export async function GET(request: Request): Promise<Response> {
  const probe = new URL(request.url).searchParams.get('probe');

  if (probe === 'liveness') {
    return NextResponse.json({
      status: 'ok',
      service: 'dashboard',
      version: APP_VERSION,
      timestamp: new Date().toISOString(),
    });
  }

  const { ready, checks } = await checkReadiness();

  return NextResponse.json(
    {
      status: ready ? 'ok' : 'degraded',
      service: 'dashboard',
      version: APP_VERSION,
      checks: Object.fromEntries(
        checks.map((check) => [
          check.name,
          {
            status: check.status,
            ...(check.latencyMs !== undefined ? { latencyMs: check.latencyMs } : {}),
          },
        ]),
      ),
      timestamp: new Date().toISOString(),
    },
    { status: ready ? 200 : 503, headers: { 'cache-control': 'no-store' } },
  );
}
