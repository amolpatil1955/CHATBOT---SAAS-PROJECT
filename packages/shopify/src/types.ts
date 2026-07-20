/** Minimal shape of a Shopify session/credential set. */
export interface ShopifySession {
  shop: string;
  accessToken: string;
  scope: string;
}

/** Supported webhook topics — extend as handlers are added. */
export type WebhookTopic =
  'app/uninstalled' | 'products/create' | 'products/update' | 'products/delete' | 'shop/update';
