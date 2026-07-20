import '@shopify/shopify-app-remix/adapters/node';

import { onboardMerchant } from '@chatbot-pro/core';
import { ApiVersion, AppDistribution, shopifyApp } from '@shopify/shopify-app-remix/server';
import { PrismaSessionStorage } from '@shopify/shopify-app-session-storage-prisma';

import { prisma } from './db.server';

/**
 * Central Shopify app instance (OAuth, session storage, webhooks, Admin API).
 *
 * Infrastructure wiring only. The `afterAuth` hook delegates ALL business logic
 * (tenant provisioning) to @chatbot-pro/core — nothing domain-specific lives here.
 */
const shopify = shopifyApp({
  apiKey: process.env.SHOPIFY_API_KEY ?? '',
  apiSecretKey: process.env.SHOPIFY_API_SECRET ?? '',
  apiVersion: ApiVersion.January25,
  // Access scopes are declared in shopify.app.toml and managed by Shopify
  // (managed installation via unstable_newEmbeddedAuthStrategy).
  appUrl: process.env.SHOPIFY_APP_URL ?? 'https://localhost:3001',
  authPathPrefix: '/auth',
  sessionStorage: new PrismaSessionStorage(prisma),
  distribution: AppDistribution.AppStore,
  future: {
    unstable_newEmbeddedAuthStrategy: true,
    removeRest: true,
  },
  hooks: {
    // Runs once Shopify OAuth (or token exchange) establishes a session.
    afterAuth: async ({ session, admin }) => {
      await shopify.registerWebhooks({ session });

      // Create/update Organization + Store + owner User, then land in /dashboard.
      await onboardMerchant({
        shopDomain: session.shop,
        accessToken: session.accessToken ?? null,
        graphql: admin.graphql,
      });
    },
  },
});

export default shopify;
export const apiVersion = ApiVersion.January25;
export const addDocumentResponseHeaders = shopify.addDocumentResponseHeaders;
export const authenticate = shopify.authenticate;
export const unauthenticated = shopify.unauthenticated;
export const login = shopify.login;
export const registerWebhooks = shopify.registerWebhooks;
export const sessionStorage = shopify.sessionStorage;
