import { prisma, Role } from '@chatbot-pro/database';
import { slugify } from '@chatbot-pro/shared/utils';
import { fetchShopProfile } from '@chatbot-pro/shopify';

import { getMerchantContext } from './context';

import type { MerchantContext, MerchantUserInput, ProvisionMerchantInput } from './types';
import type { Prisma } from '@chatbot-pro/database';
import type { AdminGraphqlClient } from '@chatbot-pro/shopify';

/** Derive a stable, URL-safe org slug from the (globally unique) shop domain. */
function deriveSlug(shopDomain: string): string {
  const base = slugify(shopDomain.replace(/\.myshopify\.com$/i, ''));
  return base || 'store';
}

/** Ensure the derived slug is unique, appending a numeric suffix if needed. */
async function uniqueSlug(tx: Prisma.TransactionClient, base: string): Promise<string> {
  let slug = base;
  let suffix = 1;
  while (await tx.organization.findUnique({ where: { slug }, select: { id: true } })) {
    suffix += 1;
    slug = `${base}-${suffix}`;
  }
  return slug;
}

function fullName(user?: MerchantUserInput | null): string | null {
  if (!user) return null;
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return name.length > 0 ? name : null;
}

/**
 * Idempotently create or update the Organization, Store, and owner User for a
 * merchant. Runs in a single transaction so the tenant graph is never partial.
 *
 * Called after Shopify OAuth completes (see the app's `afterAuth` hook).
 */
export async function provisionMerchant(input: ProvisionMerchantInput): Promise<MerchantContext> {
  const { shopDomain, profile } = input;

  await prisma.$transaction(async (tx) => {
    // 1. Resolve (or create) the owning organization.
    const existing = await tx.store.findUnique({
      where: { shopifyDomain: shopDomain },
      select: { organizationId: true },
    });

    let organizationId: string;
    if (existing) {
      organizationId = existing.organizationId;
      if (profile?.name) {
        await tx.organization.update({
          where: { id: organizationId },
          data: { name: profile.name },
        });
      }
    } else {
      const organization = await tx.organization.create({
        data: {
          name: profile?.name ?? shopDomain,
          slug: await uniqueSlug(tx, deriveSlug(shopDomain)),
        },
        select: { id: true },
      });
      organizationId = organization.id;
    }

    // 2. Upsert the store. Only overwrite fields we actually have values for
    //    (exactOptionalPropertyTypes-safe: never assign `undefined`).
    const storeProfile = {
      ...(profile?.name != null ? { name: profile.name } : {}),
      ...(profile?.email != null ? { email: profile.email } : {}),
      ...(profile?.planDisplayName != null ? { planName: profile.planDisplayName } : {}),
      ...(profile?.currencyCode != null ? { currency: profile.currencyCode } : {}),
      ...(profile?.country != null ? { country: profile.country } : {}),
      ...(input.accessToken != null ? { accessToken: input.accessToken } : {}),
    };

    await tx.store.upsert({
      where: { shopifyDomain: shopDomain },
      create: { organizationId, shopifyDomain: shopDomain, uninstalledAt: null, ...storeProfile },
      update: { uninstalledAt: null, ...storeProfile },
    });

    // 3. Upsert the owner user when we can identify one.
    const email = input.user?.email ?? profile?.email ?? null;
    if (email) {
      const name = fullName(input.user) ?? profile?.name ?? null;
      const userData = {
        ...(name != null ? { name } : {}),
        ...(input.user?.shopifyUserId != null ? { shopifyUserId: input.user.shopifyUserId } : {}),
        lastLoginAt: new Date(),
      };
      await tx.user.upsert({
        where: { organizationId_email: { organizationId, email } },
        create: { organizationId, email, role: Role.OWNER, ...userData },
        update: userData,
      });
    }
  });

  const context = await getMerchantContext(shopDomain);
  if (!context) {
    throw new Error(`Provisioning did not yield a context for ${shopDomain}`);
  }
  return context;
}

/**
 * End-to-end onboarding from a Shopify session: fetch the shop profile via the
 * Admin API, then provision the tenant graph. This is the single entry point
 * the embedded app calls from its `afterAuth` hook.
 */
export async function onboardMerchant(params: {
  shopDomain: string;
  accessToken?: string | null;
  graphql: AdminGraphqlClient;
  user?: MerchantUserInput | null;
}): Promise<MerchantContext> {
  const profile = await fetchShopProfile(params.graphql);
  return provisionMerchant({
    shopDomain: params.shopDomain,
    accessToken: params.accessToken ?? null,
    profile,
    user: params.user ?? null,
  });
}

/** Mark a store uninstalled (from the `app/uninstalled` webhook). */
export async function markStoreUninstalled(shopDomain: string): Promise<void> {
  await prisma.store.updateMany({
    where: { shopifyDomain: shopDomain },
    data: { uninstalledAt: new Date(), accessToken: null },
  });
}
