/**
 * @chatbot-pro/shopify — Shopify Admin API + webhooks integration.
 *
 * Centralizes OAuth, Admin GraphQL/REST access, webhook verification, and
 * product sync so both the embedded app and background workers share one
 * client. Scaffolding only.
 */
export * from './types';
export * from './client';
export * from './webhooks';
export * from './sync';
export * from './profile';
