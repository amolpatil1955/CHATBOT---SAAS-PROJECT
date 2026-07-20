import { parsePlanId, startSubscription } from '@chatbot-pro/core/billing';

import { guard } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Subscribe to / change plan. Body: `{ plan }`. Returns a Shopify confirmation URL or activates immediately. */
export async function POST(request: Request): Promise<Response> {
  const denied = await guard('billing:manage', { route: 'billing/subscribe' });
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const planId = parsePlanId((body as { plan?: unknown })?.plan);
  if (!planId) return Response.json({ error: 'Unknown plan.' }, { status: 400 });

  const origin = new URL(request.url).origin;
  const returnUrl = `${origin}/api/billing/callback`;

  try {
    const result = await startSubscription(planId, returnUrl);
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to start subscription.';
    return Response.json({ error: message }, { status: 400 });
  }
}
