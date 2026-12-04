import { createMembershipStore } from '@/api/mock/membership-store';

import { createMockBillingClient } from '../mock-client';
import { billingErrorFor, periodMonthsFrom, toPlan, toPlans, type StorePackageLike } from '../plans';

const pkg = (identifier: string, priceString: string, period: string, perMonth: string | null): StorePackageLike => ({
  identifier,
  product: { identifier: `p-${identifier}`, priceString, pricePerMonthString: perMonth, subscriptionPeriod: period },
});

describe('toPlan', () => {
  it('uses the store’s own localized strings for GBP', () => {
    const plan = toPlan(pkg('$rc_three_month', '£19.99', 'P3M', '£6.66'), 'app_store')!;
    expect(plan).toMatchObject({
      key: 'quarterly',
      price: '£19.99',
      periodLabel: '3 months',
      periodMonths: 3,
      billedLabel: '£19.99 every 3 months',
      perMonth: '£6.66',
    });
    expect(plan.renewalTerms).toContain('charged £19.99 every 3 months when you confirm');
    expect(plan.renewalTerms).toContain('renews automatically');
    expect(plan.renewalTerms).toContain('Apple Account subscriptions');
    expect(plan.renewalTerms).toContain('24 hours before');
  });

  it('passes other currencies and formats through untouched', () => {
    const plan = toPlan(pkg('$rc_monthly', '8,99 €', 'P1M', '8,99 €'), 'play_store')!;
    expect(plan).toMatchObject({ key: 'monthly', price: '8,99 €', billedLabel: '8,99 € every month', perMonth: null });
    expect(plan.renewalTerms).toContain('Google Play subscriptions');
  });

  it('ignores packages Blinger does not sell (no weekly, annual or lifetime)', () => {
    expect(toPlan(pkg('$rc_weekly', '£2.99', 'P1W', null), 'test')).toBeNull();
    expect(toPlan(pkg('$rc_annual', '£59.99', 'P1Y', '£5.00'), 'test')).toBeNull();
    expect(toPlan(pkg('$rc_lifetime', '£99', '', null), 'test')).toBeNull();
  });

  it('orders monthly before quarterly', () => {
    const plans = toPlans([pkg('$rc_three_month', '$19.99', 'P3M', '$6.66'), pkg('$rc_monthly', '$7.99', 'P1M', '$7.99')], 'test');
    expect(plans.map((p) => p.key)).toEqual(['monthly', 'quarterly']);
  });

  it('reads ISO 8601 periods', () => {
    expect(periodMonthsFrom('P1M')).toBe(1);
    expect(periodMonthsFrom('P3M')).toBe(3);
    expect(periodMonthsFrom('P1Y')).toBe(12);
    expect(periodMonthsFrom('P7D')).toBeNull();
  });
});

describe('billingErrorFor', () => {
  it('maps RevenueCat error codes to plain messages', () => {
    expect(billingErrorFor('10').kind).toBe('network');
    expect(billingErrorFor('6').kind).toBe('already_owned');
    expect(billingErrorFor('7').kind).toBe('receipt_in_use');
    expect(billingErrorFor('5').kind).toBe('unavailable');
    expect(billingErrorFor('11').kind).toBe('configuration');
    expect(billingErrorFor('999').kind).toBe('unknown');
    expect(billingErrorFor(null).message).toMatch(/Nothing was charged/);
  });
});

describe('mock billing client', () => {
  const setup = () => {
    const store = createMembershipStore({ confirmDelayMs: 0 });
    const billing = createMockBillingClient(store, { latencyMs: 0 });
    return { store, billing };
  };

  it('needs a signed-in customer and records purchases on the store side', async () => {
    const { store, billing } = setup();
    await expect(billing.purchase('monthly')).rejects.toMatchObject({ kind: 'configuration' });
    await billing.logIn('bill-1');
    await expect(billing.purchase('monthly')).resolves.toEqual({ status: 'purchased' });
    expect(store.hasStorePurchase('bill-1')).toBe(true);
    await expect(billing.restore()).resolves.toEqual({ restored: true });
  });

  it('simulates cancelled, pending and failed purchases without charging', async () => {
    const { store, billing } = setup();
    await billing.logIn('bill-2');
    billing.setScenario('cancelled');
    await expect(billing.purchase('quarterly')).resolves.toEqual({ status: 'cancelled' });
    billing.setScenario('pending');
    await expect(billing.purchase('quarterly')).resolves.toEqual({ status: 'pending' });
    billing.setScenario('network_error');
    await expect(billing.purchase('quarterly')).rejects.toMatchObject({ kind: 'network' });
    expect(store.hasStorePurchase('bill-2')).toBe(false);
    // Scenarios are one-shot.
    expect(billing.scenario()).toBe('success');
  });

  it('forgets the customer on logout so another account cannot restore it', async () => {
    const { billing } = setup();
    await billing.logIn('bill-3');
    await billing.purchase('monthly');
    await billing.logOut();
    await billing.logIn('bill-4');
    await expect(billing.restore()).resolves.toEqual({ restored: false });
  });

  it('offers exactly the two Plus plans with preview prices', async () => {
    const { billing } = setup();
    const plans = await billing.getPlans();
    expect(plans.map((p) => [p.key, p.billedLabel, p.perMonth])).toEqual([
      ['monthly', '£7.99 every month', null],
      ['quarterly', '£19.99 every 3 months', '£6.66'],
    ]);
  });
});
