import { prisma } from '@chatbot-pro/database';
import { NotFoundError } from '@chatbot-pro/shared/errors';

import type { MerchantContext, OnboardingStatus } from './types';
import type { Prisma } from '@chatbot-pro/database';

const ONBOARDING_TOTAL = 3;

type StoreWithOrg = Prisma.StoreGetPayload<{
  include: { organization: { include: { users: true } } };
}>;

/** Map a persisted Store (+organization+users) into the API-facing context. */
function toMerchantContext(store: StoreWithOrg): MerchantContext {
  const owner = store.organization.users[0] ?? null;

  const onboarding: OnboardingStatus = {
    websiteConnected: store.onboardingWebsiteConnected,
    pdfsUploaded: store.onboardingPdfsUploaded,
    productsSynced: store.onboardingProductsSynced,
    completedCount:
      Number(store.onboardingWebsiteConnected) +
      Number(store.onboardingPdfsUploaded) +
      Number(store.onboardingProductsSynced),
    totalCount: ONBOARDING_TOTAL,
  };

  return {
    organization: {
      id: store.organization.id,
      name: store.organization.name,
      slug: store.organization.slug,
      plan: store.organization.plan,
    },
    store: {
      id: store.id,
      shopifyDomain: store.shopifyDomain,
      name: store.name,
      email: store.email,
      planName: store.planName,
      currency: store.currency,
      country: store.country,
      installedAt: store.installedAt,
    },
    onboarding,
    user: owner ? { id: owner.id, email: owner.email, name: owner.name, role: owner.role } : null,
  };
}

/** Load the tenant context for a shop domain, or `null` if not provisioned. */
export async function getMerchantContext(shopDomain: string): Promise<MerchantContext | null> {
  const store = await prisma.store.findUnique({
    where: { shopifyDomain: shopDomain },
    include: {
      organization: {
        include: { users: { orderBy: { createdAt: 'asc' }, take: 1 } },
      },
    },
  });

  return store ? toMerchantContext(store) : null;
}

/** Like {@link getMerchantContext} but throws when the store is not provisioned. */
export async function requireMerchantContext(shopDomain: string): Promise<MerchantContext> {
  const context = await getMerchantContext(shopDomain);
  if (!context) {
    throw new NotFoundError(`No provisioned store found for ${shopDomain}`);
  }
  return context;
}
