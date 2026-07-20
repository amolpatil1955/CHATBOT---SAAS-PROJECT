import { Plan } from '@chatbot-pro/database';
import { describe, expect, it } from 'vitest';

import { getPlan, parsePlanId, PLAN_CATALOG } from './plans';

describe('plan catalog', () => {
  it('has all five tiers ordered by price', () => {
    expect(PLAN_CATALOG.map((plan) => plan.key)).toEqual([
      'free',
      'starter',
      'pro',
      'business',
      'enterprise',
    ]);
    const prices = PLAN_CATALOG.filter((plan) => !plan.contactSales).map((plan) => plan.priceUsd);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it('marks exactly one popular plan and one contact-sales plan', () => {
    expect(PLAN_CATALOG.filter((plan) => plan.popular)).toHaveLength(1);
    expect(PLAN_CATALOG.filter((plan) => plan.contactSales)).toHaveLength(1);
  });

  it('resolves and validates plan ids', () => {
    expect(getPlan(Plan.PRO).name).toBe('Pro');
    expect(parsePlanId('PRO')).toBe(Plan.PRO);
    expect(parsePlanId('BOGUS')).toBeNull();
    expect(parsePlanId(123)).toBeNull();
  });
});
