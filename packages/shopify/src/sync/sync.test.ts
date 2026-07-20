import { createHmac } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { resolveWebhookAction, verifyWebhookHmac } from '../webhooks';

import { htmlToText, renderProductMarkdown } from './resource';
import { normalizeRestProduct } from './rest';
import { FixtureCatalogSource } from './source';

import type { ShopifyResource } from './resource';

async function collect(source: AsyncIterable<ShopifyResource>): Promise<ShopifyResource[]> {
  const out: ShopifyResource[] = [];
  for await (const resource of source) out.push(resource);
  return out;
}

describe('resource rendering', () => {
  it('renders a product with price range, tags, and variants', () => {
    const markdown = renderProductMarkdown({
      title: 'Aurora Sofa',
      description: 'A linen sofa.',
      vendor: 'Aurora',
      productType: 'Sofas',
      tags: ['linen', 'oak'],
      status: 'ACTIVE',
      priceMin: '2499.00',
      priceMax: '2699.00',
      currency: 'USD',
      variants: [{ title: 'Oatmeal', sku: 'AUR-1', price: '2499.00', available: true }],
    });
    expect(markdown).toContain('# Aurora Sofa');
    expect(markdown).toContain('2499.00–2699.00 USD');
    expect(markdown).toContain('**Tags:** linen, oak');
    expect(markdown).toContain('Oatmeal');
    expect(markdown).toContain('in stock');
  });

  it('strips HTML to readable text', () => {
    expect(htmlToText('<p>Hello<br>world</p>')).toContain('Hello');
    expect(htmlToText('<p>a &amp; b</p>')).toContain('a & b');
    expect(htmlToText(null)).toBe('');
  });
});

describe('FixtureCatalogSource', () => {
  it('yields a mix of resource types', async () => {
    const all = await collect(new FixtureCatalogSource().list());
    expect(all.length).toBeGreaterThan(5);
    expect(all.some((r) => r.type === 'PRODUCT')).toBe(true);
    expect(all.some((r) => r.type === 'POLICY')).toBe(true);
    expect(all.every((r) => r.externalId.startsWith('gid://shopify/'))).toBe(true);
  });

  it('respects the type filter', async () => {
    const products = await collect(new FixtureCatalogSource().list({ types: ['PRODUCT'] }));
    expect(products.length).toBeGreaterThan(0);
    expect(products.every((r) => r.type === 'PRODUCT')).toBe(true);
  });

  it('respects the incremental cutoff', async () => {
    const none = await collect(
      new FixtureCatalogSource().list({ updatedSince: '2099-01-01T00:00:00.000Z' }),
    );
    expect(none.length).toBe(0);
  });
});

describe('REST product normalizer', () => {
  it('maps a webhook payload into a resource', () => {
    const resource = normalizeRestProduct(
      {
        id: 5,
        title: 'Widget',
        body_html: '<p>Great widget</p>',
        handle: 'widget',
        vendor: 'Acme',
        tags: 'a, b',
        variants: [{ title: 'Default', sku: 'W1', price: '9.99', inventory_quantity: 3 }],
      },
      'shop.myshopify.com',
    );
    expect(resource.externalId).toBe('gid://shopify/Product/5');
    expect(resource.url).toBe('https://shop.myshopify.com/products/widget');
    expect(resource.bodyMarkdown).toContain('# Widget');
    expect(resource.bodyMarkdown).toContain('Great widget');
  });
});

describe('webhooks', () => {
  it('verifies a valid HMAC and rejects tampering', () => {
    const secret = 'super-secret';
    const body = '{"id":42}';
    const hmac = createHmac('sha256', secret).update(body, 'utf8').digest('base64');
    expect(verifyWebhookHmac(body, hmac, secret)).toBe(true);
    expect(verifyWebhookHmac(body, hmac, 'wrong-secret')).toBe(false);
    expect(verifyWebhookHmac(body, 'not-a-hmac', secret)).toBe(false);
    expect(verifyWebhookHmac(body, '', secret)).toBe(false);
  });

  it('maps topics to sync actions', () => {
    expect(resolveWebhookAction('products/update')).toEqual({ action: 'upsert', type: 'PRODUCT' });
    expect(resolveWebhookAction('products/delete')).toEqual({ action: 'delete', type: 'PRODUCT' });
    expect(resolveWebhookAction('orders/paid')).toBeNull();
  });
});
