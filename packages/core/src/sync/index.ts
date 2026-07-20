/**
 * Shopify sync use-case: pull a shop's catalog (products, variants, collections,
 * pages, articles, policies) into the knowledge base as Documents, then
 * auto-index them via the RAG pipeline. Runs incrementally, tracks progress +
 * history, and applies webhook-driven upserts/deletes. Apps call these; they
 * never touch the Shopify client or the database directly.
 */
export {
  startShopifySync,
  getShopifySyncStatus,
  listShopifySyncJobs,
  syncResourceNow,
  deleteResourceNow,
  resolveStoreByShopDomain,
} from './service';
export type { StartSyncInput, ShopifySyncStatusView } from './service';
export { resolveCatalogSource } from './resolve';
export { syncResourceDocument, findSyncedDocument } from './document-mapper';

// Re-export the Shopify webhook primitives so apps depend only on core.
export {
  verifyWebhookHmac,
  resolveWebhookAction,
  normalizeRestProduct,
  externalIdForDelete,
} from '@chatbot-pro/shopify';
export type { RestProductPayload, WebhookAction, ShopifyResourceType } from '@chatbot-pro/shopify';
