import type { AdminGraphqlClient } from '../profile';
import type { ShopifySession } from '../types';

/** Shopify Admin API version this client targets. */
export const SHOPIFY_API_VERSION = '2024-10';

/**
 * Build an {@link AdminGraphqlClient} from a stored session (shop + access
 * token). Used by background workers (e.g. webhook-triggered sync) that have a
 * token but no request context. In the embedded app, prefer the `graphql`
 * function from shopify-app-remix's `authenticate.admin`.
 */
export function createAdminGraphqlClient(session: ShopifySession): AdminGraphqlClient {
  const endpoint = `https://${session.shop}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`;
  return (query, options) =>
    fetch(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-shopify-access-token': session.accessToken,
      },
      body: JSON.stringify({ query, variables: options?.variables ?? {} }),
    });
}
