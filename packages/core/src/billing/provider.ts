import { prisma } from '@chatbot-pro/database';
import { createAdminGraphqlClient, type AdminGraphqlClient } from '@chatbot-pro/shopify';

import type { BillingPlan } from './plans';

export interface CreateChargeInput {
  plan: BillingPlan;
  returnUrl: string;
  /** Test charges are not billed (default true outside production). */
  test?: boolean;
}

export interface CreateChargeResult {
  chargeId: string;
  /** Shopify approval URL to redirect the merchant to (null when auto-activated). */
  confirmationUrl: string | null;
  /** True when the charge is immediately active (fixture/offline). */
  activated: boolean;
}

/** Backend that creates + cancels recurring app charges. */
export interface BillingProvider {
  readonly name: string;
  createCharge(input: CreateChargeInput): Promise<CreateChargeResult>;
  cancelCharge(chargeId: string): Promise<void>;
}

/** Offline provider: auto-approves the charge (dev / standalone dashboard). */
export class FixtureBillingProvider implements BillingProvider {
  readonly name = 'fixture';

  async createCharge(input: CreateChargeInput): Promise<CreateChargeResult> {
    return {
      chargeId: `fixture_${input.plan.key}_${Date.now()}`,
      confirmationUrl: null,
      activated: true,
    };
  }

  async cancelCharge(): Promise<void> {
    /* nothing to cancel offline */
  }
}

const APP_SUBSCRIPTION_CREATE = `#graphql
  mutation CbpAppSubscriptionCreate($name: String!, $returnUrl: URL!, $test: Boolean!, $trialDays: Int, $price: Decimal!, $interval: AppPricingInterval!) {
    appSubscriptionCreate(
      name: $name
      returnUrl: $returnUrl
      test: $test
      trialDays: $trialDays
      lineItems: [{ plan: { appRecurringPricingDetails: { price: { amount: $price, currencyCode: USD }, interval: $interval } } }]
    ) {
      appSubscription { id status }
      confirmationUrl
      userErrors { field message }
    }
  }`;

const APP_SUBSCRIPTION_CANCEL = `#graphql
  mutation CbpAppSubscriptionCancel($id: ID!) {
    appSubscriptionCancel(id: $id) {
      appSubscription { id status }
      userErrors { field message }
    }
  }`;

/** Live provider: Shopify recurring application charges via the Admin API. */
export class ShopifyBillingProvider implements BillingProvider {
  readonly name = 'shopify';

  constructor(private readonly graphql: AdminGraphqlClient) {}

  async createCharge(input: CreateChargeInput): Promise<CreateChargeResult> {
    const response = await this.graphql(APP_SUBSCRIPTION_CREATE, {
      variables: {
        name: `ChatBot Pro — ${input.plan.name}`,
        returnUrl: input.returnUrl,
        test: input.test ?? true,
        trialDays: input.plan.trialDays,
        price: input.plan.priceUsd,
        interval: input.plan.interval,
      },
    });
    const body = (await response.json()) as {
      data?: {
        appSubscriptionCreate?: {
          appSubscription?: { id: string; status: string } | null;
          confirmationUrl?: string | null;
          userErrors?: { message: string }[];
        };
      };
    };
    const payload = body.data?.appSubscriptionCreate;
    if (!payload || (payload.userErrors && payload.userErrors.length > 0)) {
      throw new Error(
        payload?.userErrors?.map((error) => error.message).join('; ') ??
          'appSubscriptionCreate failed.',
      );
    }
    return {
      chargeId: payload.appSubscription?.id ?? '',
      confirmationUrl: payload.confirmationUrl ?? null,
      activated: false,
    };
  }

  async cancelCharge(chargeId: string): Promise<void> {
    if (!chargeId) return;
    await this.graphql(APP_SUBSCRIPTION_CANCEL, { variables: { id: chargeId } });
  }
}

/**
 * Resolve the billing provider for an organization: the live Shopify provider
 * when a store has an access token, else the offline fixture. Forced to fixture
 * with `SHOPIFY_SYNC_SOURCE=fixture`.
 */
export async function resolveBillingProvider(organizationId: string): Promise<BillingProvider> {
  if (process.env.SHOPIFY_SYNC_SOURCE === 'fixture') return new FixtureBillingProvider();

  const store = await prisma.store.findFirst({
    where: {
      organizationId,
      accessToken: { not: null },
      shopifyDomain: { endsWith: '.myshopify.com' },
    },
    select: { shopifyDomain: true, accessToken: true },
  });
  if (store?.accessToken) {
    return new ShopifyBillingProvider(
      createAdminGraphqlClient({
        shop: store.shopifyDomain,
        accessToken: store.accessToken,
        scope: '',
      }),
    );
  }
  return new FixtureBillingProvider();
}
