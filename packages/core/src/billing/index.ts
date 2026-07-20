/**
 * Billing use-case: plan catalog, Shopify recurring app charges (with an offline
 * fixture), subscription lifecycle (subscribe/activate/change/cancel + trials),
 * usage tracking + limits, and billing history. Apps call these; they never
 * touch the Shopify billing API or the database directly.
 */
export { PLAN_CATALOG, getPlan, parsePlanId } from './plans';
export type { BillingPlan, PlanLimits } from './plans';
export { getUsage } from './usage';
export type { Usage } from './usage';
export {
  getBillingState,
  startSubscription,
  activateSubscription,
  cancelSubscription,
  listBillingHistory,
  isOverMessageLimit,
  isStoreOverMessageLimit,
  resolveDashboardOrg,
  resolveOrgByShopDomain,
} from './service';
export type { BillingState, BillingHistoryEntry, SubscribeResult } from './service';
export { FixtureBillingProvider, ShopifyBillingProvider, resolveBillingProvider } from './provider';
export type { BillingProvider, CreateChargeInput, CreateChargeResult } from './provider';
