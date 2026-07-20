import type { Plan, Role } from '@chatbot-pro/database';
import type { ShopProfile } from '@chatbot-pro/shopify';

/** Onboarding checklist state surfaced as dashboard cards. */
export interface OnboardingStatus {
  websiteConnected: boolean;
  pdfsUploaded: boolean;
  productsSynced: boolean;
  completedCount: number;
  totalCount: number;
}

export interface MerchantOrganization {
  id: string;
  name: string;
  slug: string;
  plan: Plan;
}

export interface MerchantStore {
  id: string;
  shopifyDomain: string;
  name: string | null;
  email: string | null;
  planName: string | null;
  currency: string | null;
  country: string | null;
  installedAt: Date;
}

export interface MerchantUser {
  id: string;
  email: string;
  name: string | null;
  role: Role;
}

/** The resolved tenant context for a signed-in merchant. */
export interface MerchantContext {
  organization: MerchantOrganization;
  store: MerchantStore;
  onboarding: OnboardingStatus;
  /** Primary owner user, if one has been recorded. */
  user: MerchantUser | null;
}

/** User details captured from an online-token Shopify session (optional). */
export interface MerchantUserInput {
  shopifyUserId?: string | null;
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}

/** Input for {@link provisionMerchant}. */
export interface ProvisionMerchantInput {
  shopDomain: string;
  accessToken?: string | null;
  profile?: ShopProfile | null;
  user?: MerchantUserInput | null;
}
