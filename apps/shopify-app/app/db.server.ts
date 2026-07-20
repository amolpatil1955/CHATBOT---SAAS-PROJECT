/**
 * Re-export the shared Prisma client so the app and the Shopify session
 * storage adapter use one connection pool.
 */
export { prisma } from '@chatbot-pro/database';
