import {
  activateSubscription,
  cancelSubscription,
  resolveOrgByShopDomain,
} from '@chatbot-pro/core';

import { authenticate } from '../shopify.server';

import type { ActionFunctionArgs } from '@remix-run/node';

/**
 * `app_subscriptions/update` webhook — keeps the local subscription mirror in
 * sync with Shopify Billing (activated on approval, downgraded on cancel). The
 * SDK verifies the HMAC before this runs.
 */
const ACTIVE_STATUSES = new Set(['ACTIVE', 'ACCEPTED']);
const DEAD_STATUSES = new Set(['CANCELLED', 'DECLINED', 'EXPIRED', 'FROZEN']);

type SubscriptionPayload = { app_subscription?: { status?: string } };

export async function action({ request }: ActionFunctionArgs) {
  const { shop, payload } = await authenticate.webhook(request);
  const status = (payload as SubscriptionPayload)?.app_subscription?.status?.toUpperCase() ?? '';

  const orgId = await resolveOrgByShopDomain(shop);
  if (orgId) {
    if (ACTIVE_STATUSES.has(status)) {
      await activateSubscription(orgId);
    } else if (DEAD_STATUSES.has(status)) {
      await cancelSubscription(orgId, true);
    }
  }

  return new Response(null, { status: 200 });
}
