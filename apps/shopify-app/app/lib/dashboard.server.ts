import { getMerchantContext, onboardMerchant } from '@chatbot-pro/core';

import { authenticate } from '../shopify.server';

import type { MerchantContext } from '@chatbot-pro/core';

export interface DashboardContext {
  merchant: MerchantContext;
  shopDomain: string;
}

/**
 * Authentication guard for every dashboard route.
 *
 * 1. `authenticate.admin` enforces a valid, embedded Shopify session (redirects
 *    to OAuth/token-exchange otherwise) — this is the security boundary.
 * 2. Resolves the tenant context from the DB, self-healing by provisioning if
 *    `afterAuth` was somehow missed. All provisioning logic lives in the core
 *    package; this helper only wires Shopify auth to it.
 */
export async function requireDashboardContext(request: Request): Promise<DashboardContext> {
  const { session, admin } = await authenticate.admin(request);

  let merchant = await getMerchantContext(session.shop);
  if (!merchant) {
    merchant = await onboardMerchant({
      shopDomain: session.shop,
      accessToken: session.accessToken ?? null,
      graphql: admin.graphql,
    });
  }

  return { merchant, shopDomain: session.shop };
}
