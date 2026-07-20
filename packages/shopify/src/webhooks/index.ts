import { createHmac, timingSafeEqual } from 'node:crypto';

import type { ShopifyResourceType } from '../sync/resource';

/**
 * Verify a Shopify webhook HMAC-SHA256 signature (base64) against the raw body,
 * in constant time. The raw, unparsed request body must be used — any
 * re-serialization changes the bytes and breaks the signature.
 */
export function verifyWebhookHmac(rawBody: string, hmacHeader: string, secret: string): boolean {
  if (!hmacHeader || !secret) return false;
  const digest = createHmac('sha256', secret).update(rawBody, 'utf8').digest('base64');
  try {
    const expected = Buffer.from(digest, 'utf8');
    const received = Buffer.from(hmacHeader, 'utf8');
    return expected.length === received.length && timingSafeEqual(expected, received);
  } catch {
    return false;
  }
}

export interface WebhookAction {
  action: 'upsert' | 'delete';
  type: ShopifyResourceType;
}

/** Webhook topic → sync action. Extend as topics are subscribed. */
export const WEBHOOK_TOPIC_ACTIONS: Record<string, WebhookAction> = {
  'products/create': { action: 'upsert', type: 'PRODUCT' },
  'products/update': { action: 'upsert', type: 'PRODUCT' },
  'products/delete': { action: 'delete', type: 'PRODUCT' },
  'collections/create': { action: 'upsert', type: 'COLLECTION' },
  'collections/update': { action: 'upsert', type: 'COLLECTION' },
  'collections/delete': { action: 'delete', type: 'COLLECTION' },
};

/** Resolve the sync action for an inbound webhook topic (null if unhandled). */
export function resolveWebhookAction(topic: string): WebhookAction | null {
  return WEBHOOK_TOPIC_ACTIONS[topic] ?? null;
}
