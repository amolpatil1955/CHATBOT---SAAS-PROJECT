import { markStoreUninstalled } from '@chatbot-pro/core';

import { authenticate } from '../shopify.server';

import type { ActionFunctionArgs } from '@remix-run/node';

/**
 * `app/uninstalled` webhook. The SDK verifies the HMAC before this runs; we
 * then delegate the state change to @chatbot-pro/core (business logic stays
 * out of the app).
 */
export async function action({ request }: ActionFunctionArgs) {
  const { shop, session, topic } = await authenticate.webhook(request);

  // If the session was already deleted, there's nothing to do.
  if (session) {
    await markStoreUninstalled(shop);
  }

  console.warn(`[webhook] ${topic} processed for ${shop}`);
  return new Response();
}
