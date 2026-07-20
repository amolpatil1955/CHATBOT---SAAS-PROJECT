/**
 * Shop profile retrieval via the Shopify Admin GraphQL API.
 *
 * Kept dependency-injected: callers pass in the Admin `graphql` function (from
 * shopify-app-remix's `authenticate.admin`) so this package never has to
 * construct or own a Shopify client/session.
 */

/** Minimal structural type of shopify-app-remix's Admin `graphql` function. */
export type AdminGraphqlClient = (
  query: string,
  options?: { variables?: Record<string, unknown> },
) => Promise<Response>;

/** Normalized shop details used to provision/refresh a Store. */
export interface ShopProfile {
  shopifyDomain: string;
  name: string;
  email: string | null;
  planDisplayName: string | null;
  currencyCode: string | null;
  country: string | null;
}

export const SHOP_PROFILE_QUERY = `#graphql
  query ChatBotProShopProfile {
    shop {
      name
      myshopifyDomain
      email
      contactEmail
      currencyCode
      billingAddress {
        country
      }
      plan {
        displayName
      }
    }
  }
`;

interface ShopProfileResponse {
  data?: {
    shop?: {
      name: string;
      myshopifyDomain: string;
      email: string | null;
      contactEmail: string | null;
      currencyCode: string | null;
      billingAddress: { country: string | null } | null;
      plan: { displayName: string | null } | null;
    } | null;
  };
}

/**
 * Fetch and normalize the connected shop's profile (name, plan, currency, …).
 * Throws if the API response is missing the shop payload.
 */
export async function fetchShopProfile(graphql: AdminGraphqlClient): Promise<ShopProfile> {
  const response = await graphql(SHOP_PROFILE_QUERY);
  const body = (await response.json()) as ShopProfileResponse;
  const shop = body.data?.shop;

  if (!shop) {
    throw new Error('Failed to fetch shop profile from the Shopify Admin API.');
  }

  return {
    shopifyDomain: shop.myshopifyDomain,
    name: shop.name,
    email: shop.email ?? shop.contactEmail ?? null,
    planDisplayName: shop.plan?.displayName ?? null,
    currencyCode: shop.currencyCode ?? null,
    country: shop.billingAddress?.country ?? null,
  };
}
