import { resolveDashboardStore } from '@chatbot-pro/core/store';
import {
  deleteResourceNow,
  externalIdForDelete,
  normalizeRestProduct,
  resolveStoreByShopDomain,
  resolveWebhookAction,
  syncResourceNow,
  verifyWebhookHmac,
  type RestProductPayload,
} from '@chatbot-pro/core/sync';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Shopify webhook receiver. Verifies the HMAC against the raw body, then applies
 * the topic's sync action (upsert/delete) so the knowledge base stays current
 * automatically. Always returns 200 quickly on handled topics so Shopify does
 * not retry; auth failures return 401.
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

  const action = resolveWebhookAction(topic);
  if (!action) return Response.json({ ok: true, ignored: topic }, { status: 200 });

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  try {
    const storeId =
      (shop ? await resolveStoreByShopDomain(shop) : null) ?? (await resolveDashboardStore());

    if (action.action === 'delete') {
      const capitalized = action.type === 'PRODUCT' ? 'Product' : 'Collection';
      const externalId = externalIdForDelete(capitalized, String(payload.id ?? ''));
      await deleteResourceNow(storeId, externalId);
    } else if (action.type === 'PRODUCT') {
      await syncResourceNow(
        storeId,
        normalizeRestProduct(payload as unknown as RestProductPayload, shop || undefined),
      );
    }
    // Non-product upserts arrive without full bodies over REST webhooks; a
    // scheduled/manual sync reconciles collections/pages/articles/policies.

    return Response.json({ ok: true }, { status: 200 });
  } catch (error) {
    reportRouteError('shopify/webhooks', error, request);
    return Response.json({ error: 'Webhook handling failed.' }, { status: 500 });
  }
}
