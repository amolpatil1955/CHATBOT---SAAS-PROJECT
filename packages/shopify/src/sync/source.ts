import {
  htmlToText,
  renderBodyMarkdown,
  renderProductMarkdown,
  type ProductVariantInput,
  type ShopifyResource,
  type ShopifyResourceType,
} from './resource';

import type { AdminGraphqlClient } from '../profile';

export interface CatalogSyncOptions {
  /** Which resource types to sync. Defaults to all. */
  types?: ShopifyResourceType[];
  /** Only yield resources updated at/after this ISO timestamp (incremental). */
  updatedSince?: string | null;
}

/**
 * Source of syncable Shopify catalog resources. Two implementations: a live
 * Admin GraphQL source, and an offline deterministic fixture source so the full
 * sync → index → chat pipeline runs without a connected store.
 */
export interface ShopifyCatalogSource {
  readonly name: string;
  list(options?: CatalogSyncOptions): AsyncIterable<ShopifyResource>;
}

const ALL_TYPES: ShopifyResourceType[] = ['PRODUCT', 'COLLECTION', 'PAGE', 'ARTICLE', 'POLICY'];

function wanted(options: CatalogSyncOptions | undefined, type: ShopifyResourceType): boolean {
  return (options?.types ?? ALL_TYPES).includes(type);
}

function isFresh(updatedAt: string, since: string | null | undefined): boolean {
  if (!since) return true;
  return new Date(updatedAt).getTime() >= new Date(since).getTime();
}

// ── Admin GraphQL source ─────────────────────────────────────────────────────

interface Connection<T> {
  nodes: T[];
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
}

interface ProductNode {
  id: string;
  title: string;
  handle: string;
  descriptionHtml: string | null;
  productType: string | null;
  vendor: string | null;
  tags: string[];
  status: string | null;
  updatedAt: string;
  onlineStoreUrl: string | null;
  priceRangeV2?: {
    minVariantPrice: { amount: string; currencyCode: string } | null;
    maxVariantPrice: { amount: string; currencyCode: string } | null;
  } | null;
  variants?: Connection<{
    title: string;
    sku: string | null;
    price: string | null;
    availableForSale: boolean;
  }>;
}

interface SimpleNode {
  id: string;
  title: string;
  handle: string;
  updatedAt: string;
  descriptionHtml?: string | null;
  body?: string | null;
  onlineStoreUrl?: string | null;
}

const PRODUCTS_QUERY = `#graphql
  query CbpProducts($cursor: String, $query: String) {
    products(first: 50, after: $cursor, query: $query, sortKey: UPDATED_AT) {
      pageInfo { hasNextPage endCursor }
      nodes {
        id title handle descriptionHtml productType vendor tags status updatedAt onlineStoreUrl
        priceRangeV2 {
          minVariantPrice { amount currencyCode }
          maxVariantPrice { amount currencyCode }
        }
        variants(first: 100) { nodes { title sku price availableForSale } }
      }
    }
  }`;

const COLLECTIONS_QUERY = `#graphql
  query CbpCollections($cursor: String, $query: String) {
    collections(first: 50, after: $cursor, query: $query, sortKey: UPDATED_AT) {
      pageInfo { hasNextPage endCursor }
      nodes { id title handle descriptionHtml updatedAt }
    }
  }`;

const PAGES_QUERY = `#graphql
  query CbpPages($cursor: String) {
    pages(first: 50, after: $cursor) {
      pageInfo { hasNextPage endCursor }
      nodes { id title handle body updatedAt }
    }
  }`;

const ARTICLES_QUERY = `#graphql
  query CbpArticles($cursor: String) {
    articles(first: 50, after: $cursor) {
      pageInfo { hasNextPage endCursor }
      nodes { id title handle body updatedAt }
    }
  }`;

const POLICIES_QUERY = `#graphql
  query CbpPolicies {
    shop { shopPolicies { id title body url type } }
  }`;

export class GraphqlCatalogSource implements ShopifyCatalogSource {
  readonly name = 'shopify-graphql';

  constructor(private readonly graphql: AdminGraphqlClient) {}

  async *list(options?: CatalogSyncOptions): AsyncIterable<ShopifyResource> {
    const since = options?.updatedSince ?? null;
    const query = since ? `updated_at:>='${since}'` : undefined;

    if (wanted(options, 'PRODUCT')) yield* this.products(query);
    if (wanted(options, 'COLLECTION')) yield* this.collections(query);
    if (wanted(options, 'PAGE')) yield* this.simple('PAGE', PAGES_QUERY, 'pages', since);
    if (wanted(options, 'ARTICLE'))
      yield* this.simple('ARTICLE', ARTICLES_QUERY, 'articles', since);
    if (wanted(options, 'POLICY')) yield* this.policies();
  }

  private async request(query: string, variables: Record<string, unknown>): Promise<unknown> {
    const response = await this.graphql(query, { variables });
    const body = (await response.json()) as { data?: unknown; errors?: unknown };
    if (!body.data) throw new Error('Shopify Admin API returned no data.');
    return body.data;
  }

  private async *products(query: string | undefined): AsyncIterable<ShopifyResource> {
    let cursor: string | null = null;
    do {
      const data = (await this.request(PRODUCTS_QUERY, { cursor, query })) as {
        products: Connection<ProductNode>;
      };
      for (const node of data.products.nodes) {
        const variants: ProductVariantInput[] = (node.variants?.nodes ?? []).map((variant) => ({
          title: variant.title,
          sku: variant.sku,
          price: variant.price,
          available: variant.availableForSale,
        }));
        const currency = node.priceRangeV2?.minVariantPrice?.currencyCode ?? null;
        const bodyMarkdown = renderProductMarkdown({
          title: node.title,
          description: htmlToText(node.descriptionHtml),
          vendor: node.vendor,
          productType: node.productType,
          tags: node.tags,
          status: node.status,
          priceMin: node.priceRangeV2?.minVariantPrice?.amount ?? null,
          priceMax: node.priceRangeV2?.maxVariantPrice?.amount ?? null,
          currency,
          variants,
        });
        yield {
          externalId: node.id,
          type: 'PRODUCT',
          title: node.title,
          handle: node.handle,
          url: node.onlineStoreUrl,
          bodyMarkdown,
          updatedAt: node.updatedAt,
          metadata: {
            vendor: node.vendor,
            productType: node.productType,
            tags: node.tags,
            variantCount: variants.length,
          },
        };
      }
      cursor = data.products.pageInfo.hasNextPage ? data.products.pageInfo.endCursor : null;
    } while (cursor);
  }

  private async *collections(query: string | undefined): AsyncIterable<ShopifyResource> {
    let cursor: string | null = null;
    do {
      const data = (await this.request(COLLECTIONS_QUERY, { cursor, query })) as {
        collections: Connection<SimpleNode>;
      };
      for (const node of data.collections.nodes) {
        yield {
          externalId: node.id,
          type: 'COLLECTION',
          title: node.title,
          handle: node.handle,
          url: node.onlineStoreUrl ?? null,
          bodyMarkdown: renderBodyMarkdown(node.title, htmlToText(node.descriptionHtml)),
          updatedAt: node.updatedAt,
          metadata: {},
        };
      }
      cursor = data.collections.pageInfo.hasNextPage ? data.collections.pageInfo.endCursor : null;
    } while (cursor);
  }

  private async *simple(
    type: ShopifyResourceType,
    query: string,
    field: 'pages' | 'articles',
    since: string | null,
  ): AsyncIterable<ShopifyResource> {
    let cursor: string | null = null;
    do {
      const data = (await this.request(query, { cursor })) as Record<
        string,
        Connection<SimpleNode>
      >;
      const connection = data[field];
      if (!connection) return;
      for (const node of connection.nodes) {
        if (!isFresh(node.updatedAt, since)) continue;
        yield {
          externalId: node.id,
          type,
          title: node.title,
          handle: node.handle,
          url: node.onlineStoreUrl ?? null,
          bodyMarkdown: renderBodyMarkdown(node.title, htmlToText(node.body)),
          updatedAt: node.updatedAt,
          metadata: {},
        };
      }
      cursor = connection.pageInfo.hasNextPage ? connection.pageInfo.endCursor : null;
    } while (cursor);
  }

  private async *policies(): AsyncIterable<ShopifyResource> {
    const data = (await this.request(POLICIES_QUERY, {})) as {
      shop: {
        shopPolicies: {
          id: string;
          title: string;
          body: string;
          url: string | null;
          type: string;
        }[];
      };
    };
    for (const policy of data.shop.shopPolicies) {
      yield {
        externalId: policy.id,
        type: 'POLICY',
        title: policy.title,
        handle: null,
        url: policy.url,
        bodyMarkdown: renderBodyMarkdown(policy.title, htmlToText(policy.body)),
        updatedAt: new Date(0).toISOString(),
        metadata: { policyType: policy.type },
      };
    }
  }
}

// ── Offline fixture source ───────────────────────────────────────────────────

const FIXTURE_UPDATED = '2026-07-01T00:00:00.000Z';

function fixtureProduct(
  id: number,
  title: string,
  description: string,
  price: string,
  extras: Partial<{
    vendor: string;
    productType: string;
    tags: string[];
    variants: ProductVariantInput[];
  }> = {},
): ShopifyResource {
  const variants = extras.variants ?? [
    { title: 'Default', sku: `SKU-${id}`, price, available: true },
  ];
  return {
    externalId: `gid://shopify/Product/${id}`,
    type: 'PRODUCT',
    title,
    handle: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    url: `https://demo-store.myshopify.com/products/${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    bodyMarkdown: renderProductMarkdown({
      title,
      description,
      vendor: extras.vendor ?? 'House Brand',
      productType: extras.productType ?? 'General',
      tags: extras.tags ?? [],
      status: 'ACTIVE',
      priceMin: price,
      priceMax: variants.reduce(
        (max, v) => (v.price && Number(v.price) > Number(max) ? v.price : max),
        price,
      ),
      currency: 'USD',
      variants,
    }),
    updatedAt: FIXTURE_UPDATED,
    metadata: { vendor: extras.vendor ?? 'House Brand', fixture: true },
  };
}

/** Deterministic sample catalog for offline dev/CI (no connected store). */
export class FixtureCatalogSource implements ShopifyCatalogSource {
  readonly name = 'shopify-fixture';

  async *list(options?: CatalogSyncOptions): AsyncIterable<ShopifyResource> {
    const since = options?.updatedSince ?? null;
    const resources: ShopifyResource[] = [];

    resources.push(
      fixtureProduct(
        1001,
        'Aurora Linen Sofa',
        'A three-seat linen sofa with a solid oak frame and feather-blend cushions.',
        '2499.00',
        {
          vendor: 'Aurora Home',
          productType: 'Sofas',
          tags: ['living room', 'linen', 'oak'],
          variants: [
            { title: 'Oatmeal', sku: 'AUR-SOFA-OAT', price: '2499.00', available: true },
            { title: 'Slate', sku: 'AUR-SOFA-SLT', price: '2499.00', available: false },
          ],
        },
      ),
      fixtureProduct(
        1002,
        'Meridian Walnut Dining Table',
        'A solid walnut dining table seating six, finished with natural oil.',
        '1899.00',
        {
          vendor: 'Meridian',
          productType: 'Tables',
          tags: ['dining', 'walnut'],
        },
      ),
      fixtureProduct(
        1003,
        'Cove Ceramic Lamp',
        'A hand-thrown ceramic table lamp with a linen shade. Warm dimmable LED included.',
        '189.00',
        {
          vendor: 'Cove Studio',
          productType: 'Lighting',
          tags: ['lighting', 'ceramic'],
        },
      ),
      fixtureProduct(
        1004,
        'Harbor Wool Rug',
        'A hand-knotted wool rug in a muted geometric pattern. Available in three sizes.',
        '649.00',
        {
          vendor: 'Harbor',
          productType: 'Rugs',
          tags: ['rug', 'wool'],
          variants: [
            { title: '5x8', sku: 'HAR-RUG-58', price: '649.00', available: true },
            { title: '8x10', sku: 'HAR-RUG-810', price: '1049.00', available: true },
            { title: '9x12', sku: 'HAR-RUG-912', price: '1399.00', available: true },
          ],
        },
      ),
      fixtureProduct(
        1005,
        'Solstice Brass Floor Lamp',
        'An adjustable brass floor lamp with a marble base.',
        '429.00',
        {
          vendor: 'Solstice',
          productType: 'Lighting',
          tags: ['lighting', 'brass'],
        },
      ),
    );

    resources.push(
      {
        externalId: 'gid://shopify/Collection/2001',
        type: 'COLLECTION',
        title: 'Living Room',
        handle: 'living-room',
        url: 'https://demo-store.myshopify.com/collections/living-room',
        bodyMarkdown: renderBodyMarkdown(
          'Living Room',
          'Sofas, rugs, lighting and tables for a warm, considered living space.',
        ),
        updatedAt: FIXTURE_UPDATED,
        metadata: {},
      },
      {
        externalId: 'gid://shopify/Page/3001',
        type: 'PAGE',
        title: 'Shipping & Delivery',
        handle: 'shipping',
        url: 'https://demo-store.myshopify.com/pages/shipping',
        bodyMarkdown: renderBodyMarkdown(
          'Shipping & Delivery',
          'We offer free standard shipping on orders over $150. Standard delivery takes 3–5 business days; furniture ships white-glove in 2–3 weeks. We currently ship to the US and Canada.',
        ),
        updatedAt: FIXTURE_UPDATED,
        metadata: {},
      },
      {
        externalId: 'gid://shopify/Article/4001',
        type: 'ARTICLE',
        title: 'How to Care for Solid Wood Furniture',
        handle: 'wood-care',
        url: 'https://demo-store.myshopify.com/blogs/journal/wood-care',
        bodyMarkdown: renderBodyMarkdown(
          'How to Care for Solid Wood Furniture',
          'Dust weekly with a soft cloth, keep out of direct sunlight, and re-oil natural finishes every six months. Avoid placing hot items directly on the surface.',
        ),
        updatedAt: FIXTURE_UPDATED,
        metadata: {},
      },
      {
        externalId: 'gid://shopify/ShopPolicy/refund',
        type: 'POLICY',
        title: 'Refund Policy',
        handle: null,
        url: 'https://demo-store.myshopify.com/policies/refund-policy',
        bodyMarkdown: renderBodyMarkdown(
          'Refund Policy',
          'Returns are accepted within 30 days of delivery for unused items in original packaging. Custom and final-sale items are not returnable. Refunds are issued to the original payment method within 5–7 business days of receipt.',
        ),
        updatedAt: FIXTURE_UPDATED,
        metadata: { policyType: 'REFUND_POLICY' },
      },
    );

    for (const resource of resources) {
      if (!wanted(options, resource.type)) continue;
      if (!isFresh(resource.updatedAt, since)) continue;
      yield resource;
    }
  }
}
