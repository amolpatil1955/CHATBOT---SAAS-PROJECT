import {
  htmlToText,
  renderProductMarkdown,
  type ProductVariantInput,
  type ShopifyResource,
} from './resource';

/** Shape of a Shopify REST product webhook payload (subset we use). */
export interface RestProductPayload {
  id: number | string;
  title: string;
  body_html?: string | null;
  handle?: string | null;
  product_type?: string | null;
  vendor?: string | null;
  tags?: string | null;
  status?: string | null;
  updated_at?: string | null;
  variants?: {
    title: string;
    sku?: string | null;
    price?: string | null;
    inventory_quantity?: number | null;
  }[];
}

/**
 * Normalize a REST product webhook payload into a {@link ShopifyResource} so
 * `products/create|update` webhooks can be indexed directly — without a second
 * Admin API round-trip.
 */
export function normalizeRestProduct(
  payload: RestProductPayload,
  shopDomain?: string,
): ShopifyResource {
  const variants: ProductVariantInput[] = (payload.variants ?? []).map((variant) => ({
    title: variant.title,
    sku: variant.sku ?? null,
    price: variant.price ?? null,
    available: (variant.inventory_quantity ?? 1) > 0,
  }));
  const prices = variants
    .map((variant) => Number(variant.price))
    .filter((value) => Number.isFinite(value));
  const priceMin = prices.length > 0 ? String(Math.min(...prices)) : null;
  const priceMax = prices.length > 0 ? String(Math.max(...prices)) : null;
  const tags = (payload.tags ?? '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);

  return {
    externalId: `gid://shopify/Product/${payload.id}`,
    type: 'PRODUCT',
    title: payload.title,
    handle: payload.handle ?? null,
    url: shopDomain && payload.handle ? `https://${shopDomain}/products/${payload.handle}` : null,
    bodyMarkdown: renderProductMarkdown({
      title: payload.title,
      description: htmlToText(payload.body_html),
      vendor: payload.vendor ?? null,
      productType: payload.product_type ?? null,
      tags,
      status: payload.status ?? null,
      priceMin,
      priceMax,
      currency: null,
      variants,
    }),
    updatedAt: payload.updated_at ?? new Date().toISOString(),
    metadata: { source: 'webhook' },
  };
}

/** External id for a deleted product/collection (payload has only the numeric id). */
export function externalIdForDelete(type: 'Product' | 'Collection', id: number | string): string {
  return `gid://shopify/${type}/${id}`;
}
