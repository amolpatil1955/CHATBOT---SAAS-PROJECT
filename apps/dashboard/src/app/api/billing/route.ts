import { getBillingState, listBillingHistory } from '@chatbot-pro/core/billing';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function serialize(value: unknown): unknown {
  // Infinity (unlimited plan limits) → null so it survives JSON.
  return JSON.parse(JSON.stringify(value, (_key, val) => (val === Infinity ? null : val)));
}

/** Current billing state + history for the dashboard organization. */
export async function GET(): Promise<Response> {
  try {
    const [state, history] = await Promise.all([getBillingState(), listBillingHistory()]);
    return Response.json({ ...(serialize(state) as object), history });
  } catch (error) {
    reportRouteError('billing', error);
    return Response.json({ error: 'Failed to load billing.' }, { status: 500 });
  }
}
