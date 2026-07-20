import { activateSubscription, resolveDashboardOrg } from '@chatbot-pro/core/billing';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Shopify redirects the merchant here after approving a charge. */
export async function GET(request: Request): Promise<Response> {
  const chargeId = new URL(request.url).searchParams.get('charge_id');
  try {
    const orgId = await resolveDashboardOrg();
    await activateSubscription(orgId, chargeId ?? undefined);
  } catch (error) {
    reportRouteError('billing/callback', error, request);
  }
  return Response.redirect(new URL('/billing?activated=1', request.url));
}
