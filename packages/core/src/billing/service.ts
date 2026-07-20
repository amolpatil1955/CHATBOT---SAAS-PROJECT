import { Plan, prisma, SubscriptionStatus } from '@chatbot-pro/database';
import { AppError } from '@chatbot-pro/shared/errors';

import { resolveDashboardStore } from '../store';

import { getPlan, PLAN_CATALOG, type BillingPlan, type PlanLimits } from './plans';
import { resolveBillingProvider } from './provider';
import { getUsage, type Usage } from './usage';

const PERIOD_MS = 30 * 86_400_000;

export interface BillingState {
  plan: BillingPlan;
  status: SubscriptionStatus;
  provider: string;
  currentPeriodEnd: string | null;
  trialEndsAt: string | null;
  cancelAtPeriodEnd: boolean;
  usage: Usage;
  limits: PlanLimits;
  overLimit: { messages: boolean; documents: boolean; seats: boolean };
  plans: BillingPlan[];
}

export interface BillingHistoryEntry {
  id: string;
  type: string;
  plan: Plan | null;
  amountUsd: number | null;
  status: string | null;
  note: string | null;
  createdAt: string;
}

/** Resolve the dashboard store's organization id. */
export async function resolveDashboardOrg(): Promise<string> {
  const storeId = await resolveDashboardStore();
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { organizationId: true },
  });
  if (!store) throw new AppError('NOT_FOUND', 'Dashboard organization not found.');
  return store.organizationId;
}

async function ensureSubscription(organizationId: string) {
  const existing = await prisma.subscription.findUnique({ where: { organizationId } });
  if (existing) return existing;
  return prisma.subscription.create({
    data: {
      organizationId,
      plan: Plan.FREE,
      status: SubscriptionStatus.ACTIVE,
      provider: 'fixture',
    },
  });
}

async function recordEvent(
  organizationId: string,
  type: string,
  plan: Plan | null,
  amountUsd: number | null,
  status: string | null,
  note?: string,
): Promise<void> {
  await prisma.billingEvent.create({
    data: {
      organizationId,
      type,
      ...(plan ? { plan } : {}),
      ...(amountUsd !== null ? { amountUsd } : {}),
      ...(status ? { status } : {}),
      ...(note ? { note } : {}),
    },
  });
}

/** Current subscription, usage, limits, and the plan catalog. */
export async function getBillingState(organizationId?: string): Promise<BillingState> {
  const orgId = organizationId ?? (await resolveDashboardOrg());
  const subscription = await ensureSubscription(orgId);
  const plan = getPlan(subscription.plan);
  const periodStart = subscription.currentPeriodEnd
    ? new Date(subscription.currentPeriodEnd.getTime() - PERIOD_MS)
    : undefined;
  const usage = await getUsage(orgId, periodStart);
  const limits = plan.limits;

  return {
    plan,
    status: subscription.status,
    provider: subscription.provider,
    currentPeriodEnd: subscription.currentPeriodEnd?.toISOString() ?? null,
    trialEndsAt: subscription.trialEndsAt?.toISOString() ?? null,
    cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
    usage,
    limits,
    overLimit: {
      messages: usage.messagesUsed >= limits.messagesPerMonth,
      documents: usage.documentsUsed >= limits.documents,
      seats: usage.seatsUsed >= limits.seats,
    },
    plans: PLAN_CATALOG,
  };
}

export interface SubscribeResult {
  confirmationUrl: string | null;
  activated: boolean;
  plan: Plan;
}

/**
 * Start (or change to) a plan. Free downgrades activate immediately; paid plans
 * create a charge — the live provider returns a Shopify confirmation URL to
 * redirect to, the fixture provider auto-activates. Enterprise is contact-sales.
 */
export async function startSubscription(
  planId: Plan,
  returnUrl: string,
  organizationId?: string,
): Promise<SubscribeResult> {
  const orgId = organizationId ?? (await resolveDashboardOrg());
  const plan = getPlan(planId);

  if (plan.contactSales) {
    throw new AppError('BAD_REQUEST', 'Enterprise plans are set up by our sales team.');
  }

  await ensureSubscription(orgId);

  if (plan.id === Plan.FREE) {
    await downgradeToFree(orgId, 'Downgraded to Free');
    return { confirmationUrl: null, activated: true, plan: Plan.FREE };
  }

  const provider = await resolveBillingProvider(orgId);
  const charge = await provider.createCharge({
    plan,
    returnUrl,
    test: process.env.SHOPIFY_BILLING_TEST !== 'false',
  });

  await prisma.subscription.update({
    where: { organizationId: orgId },
    data: {
      plan: plan.id,
      status: charge.activated ? SubscriptionStatus.ACTIVE : SubscriptionStatus.PENDING,
      provider: provider.name,
      shopifyChargeId: charge.chargeId,
    },
  });
  await recordEvent(
    orgId,
    'subscription_created',
    plan.id,
    plan.priceUsd,
    charge.activated ? 'ACTIVE' : 'PENDING',
  );

  if (charge.activated) {
    await activateSubscription(orgId, charge.chargeId);
  }

  return { confirmationUrl: charge.confirmationUrl, activated: charge.activated, plan: plan.id };
}

/** Mark a subscription active (from the fixture, the return callback, or a webhook). */
export async function activateSubscription(
  organizationId: string,
  chargeId?: string,
): Promise<void> {
  const subscription = await prisma.subscription.findUnique({ where: { organizationId } });
  if (!subscription) return;
  const plan = getPlan(subscription.plan);
  const now = Date.now();
  const trialEndsAt = plan.trialDays > 0 ? new Date(now + plan.trialDays * 86_400_000) : null;

  await prisma.$transaction([
    prisma.subscription.update({
      where: { organizationId },
      data: {
        status: trialEndsAt ? SubscriptionStatus.TRIALING : SubscriptionStatus.ACTIVE,
        currentPeriodEnd: new Date(now + PERIOD_MS),
        trialEndsAt,
        cancelAtPeriodEnd: false,
        ...(chargeId ? { shopifyChargeId: chargeId } : {}),
      },
    }),
    prisma.organization.update({
      where: { id: organizationId },
      data: { plan: subscription.plan },
    }),
  ]);
  await recordEvent(
    organizationId,
    trialEndsAt ? 'trial_started' : 'activated',
    subscription.plan,
    plan.priceUsd,
    'ACTIVE',
  );
}

/** Cancel: keep access until period end (default) or immediately downgrade. */
export async function cancelSubscription(
  organizationId?: string,
  immediate = false,
): Promise<void> {
  const orgId = organizationId ?? (await resolveDashboardOrg());
  const subscription = await prisma.subscription.findUnique({ where: { organizationId: orgId } });
  if (!subscription) return;

  if (subscription.shopifyChargeId) {
    const provider = await resolveBillingProvider(orgId);
    await provider.cancelCharge(subscription.shopifyChargeId).catch(() => {});
  }

  if (immediate || !subscription.currentPeriodEnd) {
    await downgradeToFree(orgId, 'Subscription cancelled');
    return;
  }

  await prisma.subscription.update({
    where: { organizationId: orgId },
    data: { cancelAtPeriodEnd: true },
  });
  await recordEvent(
    orgId,
    'cancelled',
    subscription.plan,
    null,
    'CANCELLED',
    'Cancels at period end',
  );
}

async function downgradeToFree(organizationId: string, note: string): Promise<void> {
  await prisma.$transaction([
    prisma.subscription.update({
      where: { organizationId },
      data: {
        plan: Plan.FREE,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: null,
        trialEndsAt: null,
        cancelAtPeriodEnd: false,
        shopifyChargeId: null,
        provider: 'fixture',
      },
    }),
    prisma.organization.update({ where: { id: organizationId }, data: { plan: Plan.FREE } }),
  ]);
  await recordEvent(organizationId, 'cancelled', Plan.FREE, 0, 'ACTIVE', note);
}

/** Billing history (newest first). */
export async function listBillingHistory(
  organizationId?: string,
  limit = 50,
): Promise<BillingHistoryEntry[]> {
  const orgId = organizationId ?? (await resolveDashboardOrg());
  const rows = await prisma.billingEvent.findMany({
    where: { organizationId: orgId },
    orderBy: { createdAt: 'desc' },
    take: Math.min(limit, 200),
  });
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    plan: row.plan,
    amountUsd: row.amountUsd,
    status: row.status,
    note: row.note,
    createdAt: row.createdAt.toISOString(),
  }));
}

/** Resolve an organization id from a Shopify shop domain (billing webhooks). */
export async function resolveOrgByShopDomain(shop: string): Promise<string | null> {
  const store = await prisma.store.findUnique({
    where: { shopifyDomain: shop },
    select: { organizationId: true },
  });
  return store?.organizationId ?? null;
}

/** True when the store's organization has hit its monthly message limit. */
export async function isStoreOverMessageLimit(storeId: string): Promise<boolean> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { organizationId: true },
  });
  if (!store) return false;
  return isOverMessageLimit(store.organizationId);
}

/** True when the org has hit its monthly message limit (usage enforcement). */
export async function isOverMessageLimit(organizationId: string): Promise<boolean> {
  const subscription = await prisma.subscription.findUnique({ where: { organizationId } });
  const plan = getPlan(subscription?.plan ?? Plan.FREE);
  const periodStart = subscription?.currentPeriodEnd
    ? new Date(subscription.currentPeriodEnd.getTime() - PERIOD_MS)
    : undefined;
  const usage = await getUsage(organizationId, periodStart);
  return usage.messagesUsed >= plan.limits.messagesPerMonth;
}
