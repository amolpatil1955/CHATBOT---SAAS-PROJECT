/**
 * Normalized Shopify catalog resources and the Markdown renderers that turn them
 * into knowledge-base documents. Kept database-agnostic — the core sync use-case
 * maps {@link ShopifyResourceType} onto the Prisma `DocumentSource` enum.
 */

export type ShopifyResourceType = 'PRODUCT' | 'COLLECTION' | 'PAGE' | 'ARTICLE' | 'POLICY';

/** A single syncable Shopify resource, ready for indexing. */
export interface ShopifyResource {
  /** Shopify gid, e.g. `gid://shopify/Product/123`. */
  externalId: string;
  type: ShopifyResourceType;
  title: string;
  handle: string | null;
  /** Storefront URL when published, else null. */
  url: string | null;
  /** Rendered Markdown body used as the document content. */
  bodyMarkdown: string;
  updatedAt: string;
  metadata: Record<string, unknown>;
}

/** Strip HTML to readable plain text (Shopify bodies are HTML). */
export function htmlToText(html: string | null | undefined): string {
  if (!html) return '';
  return html
    .replace(/<\s*(br|\/p|\/div|\/li|\/h[1-6])\s*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export interface ProductVariantInput {
  title: string;
  sku: string | null;
  price: string | null;
  available: boolean;
}

export interface ProductInput {
  title: string;
  description: string; // plain text
  vendor: string | null;
  productType: string | null;
  tags: string[];
  status: string | null;
  priceMin: string | null;
  priceMax: string | null;
  currency: string | null;
  variants: ProductVariantInput[];
}

/** Render a product into a rich, groundable Markdown document. */
export function renderProductMarkdown(product: ProductInput): string {
  const lines: string[] = [`# ${product.title}`, ''];
  const facts: string[] = [];
  if (product.vendor) facts.push(`**Brand:** ${product.vendor}`);
  if (product.productType) facts.push(`**Type:** ${product.productType}`);
  if (product.priceMin) {
    const price =
      product.priceMax && product.priceMax !== product.priceMin
        ? `${product.priceMin}–${product.priceMax}`
        : product.priceMin;
    facts.push(`**Price:** ${price}${product.currency ? ` ${product.currency}` : ''}`);
  }
  if (product.status) facts.push(`**Availability:** ${product.status}`);
  if (facts.length > 0) {
    lines.push(facts.join(' · '), '');
  }
  if (product.description) lines.push(product.description, '');
  if (product.tags.length > 0) lines.push(`**Tags:** ${product.tags.join(', ')}`, '');
  if (product.variants.length > 0) {
    lines.push('## Options');
    for (const variant of product.variants) {
      const parts = [variant.title];
      if (variant.price)
        parts.push(`${variant.price}${product.currency ? ` ${product.currency}` : ''}`);
      if (variant.sku) parts.push(`SKU ${variant.sku}`);
      parts.push(variant.available ? 'in stock' : 'out of stock');
      lines.push(`- ${parts.join(' — ')}`);
    }
    lines.push('');
  }
  return lines.join('\n').trim();
}

/** Render a generic titled body (collections, pages, articles, policies). */
export function renderBodyMarkdown(title: string, body: string, extra?: string): string {
  const lines: string[] = [`# ${title}`, ''];
  if (extra) lines.push(extra, '');
  if (body) lines.push(body);
  return lines.join('\n').trim();
}
