import { prisma } from '@chatbot-pro/database';
import {
  createAdminGraphqlClient,
  FixtureCatalogSource,
  GraphqlCatalogSource,
  type ShopifyCatalogSource,
} from '@chatbot-pro/shopify';

export interface ResolvedCatalogSource {
  source: ShopifyCatalogSource;
  /** True when backed by a live Admin API connection (else offline fixture). */
  live: boolean;
}

/**
 * Resolve the catalog source for a store: the live Admin GraphQL source when the
 * store has a Shopify access token, otherwise the deterministic offline fixture
 * so the full sync → index → chat pipeline runs without a connected store.
 * `SHOPIFY_SYNC_SOURCE=fixture` forces the fixture.
 */
export async function resolveCatalogSource(storeId: string): Promise<ResolvedCatalogSource> {
  if (process.env.SHOPIFY_SYNC_SOURCE === 'fixture') {
    return { source: new FixtureCatalogSource(), live: false };
  }

  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { shopifyDomain: true, accessToken: true },
  });

  if (store?.accessToken && store.shopifyDomain.endsWith('.myshopify.com')) {
    const graphql = createAdminGraphqlClient({
      shop: store.shopifyDomain,
      accessToken: store.accessToken,
      scope: '',
    });
    return { source: new GraphqlCatalogSource(graphql), live: true };
  }

  return { source: new FixtureCatalogSource(), live: false };
}
