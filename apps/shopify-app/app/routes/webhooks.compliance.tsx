import { exportCustomerData, redactCustomerData, redactShopData } from '@chatbot-pro/core';

import { authenticate } from '../shopify.server';

import type { ActionFunctionArgs } from '@remix-run/node';

/**
 * Mandatory Shopify GDPR / privacy compliance webhooks. Shopify verifies the
 * HMAC before `authenticate.webhook` returns; a single endpoint handles all
 * three topics and delegates to @chatbot-pro/core (business logic stays out of
 * the app). Always returns 200 quickly so Shopify does not retry.
 */
type CompliancePayload = {
  shop_domain?: string;
  customer?: { id?: number | string; email?: string };
};

export async function action({ request }: ActionFunctionArgs) {
  const { topic, shop, payload } = await authenticate.webhook(request);
  const body = (payload ?? {}) as CompliancePayload;
  const identifier = body.customer?.email ?? String(body.customer?.id ?? '');
  const normalized = topic.replace(/\//g, '_').toUpperCase();

  switch (normalized) {
    case 'CUSTOMERS_DATA_REQUEST':
      // Assemble the customer's stored data; production must deliver it to the
      // merchant per Shopify's policy (e.g. email/secure download).
      await exportCustomerData(shop, identifier);
      break;
    case 'CUSTOMERS_REDACT':
      await redactCustomerData(shop, identifier);
      break;
    case 'SHOP_REDACT':
      await redactShopData(shop);
      break;
    default:
      // Unknown compliance topic — acknowledge so Shopify does not retry.
      break;
  }

  return new Response(null, { status: 200 });
}
