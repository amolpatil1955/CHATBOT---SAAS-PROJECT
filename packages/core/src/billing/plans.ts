import { Plan } from '@chatbot-pro/database';
import { PLAN_LIMITS } from '@chatbot-pro/shared/constants';

export interface PlanLimits {
  messagesPerMonth: number;
  documents: number;
  seats: number;
}

export interface BillingPlan {
  id: Plan;
  /** Lowercase tier key (matches PLAN_LIMITS / PlanTier). */
  key: string;
  name: string;
  /** Monthly price in USD (0 for Free; Enterprise is contact-sales). */
  priceUsd: number;
  interval: 'EVERY_30_DAYS';
  trialDays: number;
  limits: PlanLimits;
  features: string[];
  popular?: boolean;
  /** Enterprise — no self-serve charge. */
  contactSales?: boolean;
}

/** The billable plan catalog. Limits come from the shared PLAN_LIMITS table. */
export const PLAN_CATALOG: BillingPlan[] = [
  {
    id: Plan.FREE,
    key: 'free',
    name: 'Free',
    priceUsd: 0,
    interval: 'EVERY_30_DAYS',
    trialDays: 0,
    limits: PLAN_LIMITS.free,
    features: [
      '100 AI messages / month',
      '25 documents',
      '1 seat',
      'Website crawling',
      'Chat widget',
    ],
  },
  {
    id: Plan.STARTER,
    key: 'starter',
    name: 'Starter',
    priceUsd: 29,
    interval: 'EVERY_30_DAYS',
    trialDays: 14,
    limits: PLAN_LIMITS.starter,
    features: [
      '2,000 AI messages / month',
      '500 documents',
      '3 seats',
      'PDF uploads',
      'Email support',
    ],
  },
  {
    id: Plan.PRO,
    key: 'pro',
    name: 'Pro',
    priceUsd: 99,
    interval: 'EVERY_30_DAYS',
    trialDays: 14,
    limits: PLAN_LIMITS.pro,
    features: [
      '10,000 AI messages / month',
      '2,500 documents',
      '10 seats',
      'Shopify product sync',
      'Analytics',
      'Priority support',
    ],
    popular: true,
  },
  {
    id: Plan.BUSINESS,
    key: 'business',
    name: 'Business',
    priceUsd: 299,
    interval: 'EVERY_30_DAYS',
    trialDays: 14,
    limits: PLAN_LIMITS.business,
    features: [
      '50,000 AI messages / month',
      '10,000 documents',
      '25 seats',
      'MCP platform access',
      'Custom models',
      'Dedicated support',
    ],
  },
  {
    id: Plan.ENTERPRISE,
    key: 'enterprise',
    name: 'Enterprise',
    priceUsd: 0,
    interval: 'EVERY_30_DAYS',
    trialDays: 0,
    limits: PLAN_LIMITS.enterprise,
    features: [
      'Unlimited messages',
      'Unlimited documents',
      'Unlimited seats',
      'SSO & SLA',
      'Custom integrations',
    ],
    contactSales: true,
  },
];

const BY_ID = new Map<Plan, BillingPlan>(PLAN_CATALOG.map((plan) => [plan.id, plan]));

export function getPlan(id: Plan): BillingPlan {
  return BY_ID.get(id) ?? PLAN_CATALOG[0]!;
}

/** Validate an untrusted plan id string against the catalog. */
export function parsePlanId(value: unknown): Plan | null {
  if (typeof value !== 'string') return null;
  const plan = PLAN_CATALOG.find((entry) => entry.id === value);
  return plan ? plan.id : null;
}
