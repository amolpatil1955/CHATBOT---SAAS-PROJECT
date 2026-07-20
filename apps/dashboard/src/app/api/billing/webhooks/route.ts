import {
  activateSubscription,
  cancelSubscription,
  resolveDashboardOrg,
  resolveOrgByShopDomain,
} from '@chatbot-pro/core/billing';
import { verifyWebhookHmac } from '@chatbot-pro/core/sync';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ACTIVE_STATUSES = new Set(['ACTIVE', 'ACCEPTED']);
const DEAD_STATUSES = new Set(['CANCELLED', 'DECLINED', 'EXPIRED', 'FROZEN']);

/**
 * Shopify `app_subscriptions/update` webhook — keeps the local subscription in
 * sync with the charge's state (activated on approval, downgraded on cancel).
 */
export async function POST(request: Request): Promise<Response> {
  const raw = await request.text();
  const hmac = request.headers.get('x-shopify-hmac-sha256') ?? '';
  const shop = request.headers.get('x-shopify-shop-domain') ?? '';
  const secret = process.env.SHOPIFY_WEBHOOK_SECRET ?? '';

  if (!verifyWebhookHmac(raw, hmac, secret)) {
    return Response.json({ error: 'Invalid HMAC.' }, { status: 401 });
  }

  let payload: { app_subscription?: { status?: string } };
  try {
    payload = JSON.parse(raw) as { app_subscription?: { status?: string } };
  } catch {
    return Response.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  const status = payload.app_subscription?.status?.toUpperCase() ?? '';

  try {
    const orgId =
      (shop ? await resolveOrgByShopDomain(shop) : null) ?? (await resolveDashboardOrg());
    if (ACTIVE_STATUSES.has(status)) {
      await activateSubscription(orgId);
    } else if (DEAD_STATUSES.has(status)) {
      await cancelSubscription(orgId, true);
    }
    return Response.json({ ok: true });
  } catch (error) {
    reportRouteError('billing/webhooks', error, request);
    return Response.json({ error: 'Webhook handling failed.' }, { status: 500 });
  }
}
