import { exportCustomerData, redactCustomerData, redactShopData } from '@chatbot-pro/core/gdpr';
import { verifyWebhookHmac } from '@chatbot-pro/core/sync';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface CustomerPayload {
  customer?: { id?: number | string; email?: string };
}

/**
 * Shopify GDPR mandatory compliance webhooks: `customers/data_request`,
 * `customers/redact`, and `shop/redact`. HMAC-verified. We hold no Shopify
 * customer PII beyond widget-visitor conversations, so requests operate on the
 * visitor identifier; `shop/redact` deletes all data for the shop.
 */
export async function POST(request: Request): Promise<Response> {
  const raw = await request.text();
  const hmac = request.headers.get('x-shopify-hmac-sha256') ?? '';
  const topic = request.headers.get('x-shopify-topic') ?? '';
  const shop = request.headers.get('x-shopify-shop-domain') ?? '';
  const secret = process.env.SHOPIFY_WEBHOOK_SECRET ?? '';

  if (!verifyWebhookHmac(raw, hmac, secret)) {
    return Response.json({ error: 'Invalid HMAC.' }, { status: 401 });
  }

  let payload: CustomerPayload;
  try {
    payload = JSON.parse(raw) as CustomerPayload;
  } catch {
    payload = {};
  }
  const identifier = payload.customer?.email ?? String(payload.customer?.id ?? '');

  try {
    switch (topic) {
      case 'customers/data_request': {
        const data = await exportCustomerData(shop, identifier);
        // In production, deliver `data` to the merchant per Shopify's policy.
        return Response.json({ ok: true, conversations: data.conversations.length });
      }
      case 'customers/redact': {
        const removed = await redactCustomerData(shop, identifier);
        return Response.json({ ok: true, redacted: removed });
      }
      case 'shop/redact': {
        await redactShopData(shop);
        return Response.json({ ok: true });
      }
      default:
        return Response.json({ ok: true, ignored: topic });
    }
  } catch (error) {
    reportRouteError('gdpr', error, request);
    return Response.json({ error: 'GDPR handling failed.' }, { status: 500 });
  }
}
