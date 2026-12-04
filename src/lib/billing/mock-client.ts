import type { MembershipStore } from '@/api/mock/membership-store';

import { toPlans, type StorePackageLike } from './plans';
import { BillingError, type BillingClient, type PlanKey, type StoreEntitlement } from './types';

/** What the next simulated purchase does. Set from the paywall's preview controls. */
export type MockScenario = 'success' | 'cancelled' | 'pending' | 'store_error' | 'network_error';

/** Preview prices, formatted like a UK store would. Shown with a clear "Preview" label. */
const MOCK_PACKAGES: StorePackageLike[] = [
  {
    identifier: '$rc_monthly',
    product: { identifier: 'blinger_plus_monthly', priceString: '£7.99', pricePerMonthString: '£7.99', subscriptionPeriod: 'P1M' },
  },
  {
    identifier: '$rc_three_month',
    product: { identifier: 'blinger_plus_quarterly', priceString: '£19.99', pricePerMonthString: '£6.66', subscriptionPeriod: 'P3M' },
  },
];

const PRODUCTS: Record<PlanKey, 'blinger_plus_monthly' | 'blinger_plus_quarterly'> = {
  monthly: 'blinger_plus_monthly',
  quarterly: 'blinger_plus_quarterly',
};

/**
 * Simulated store for Expo Go, web, demo sessions and tests. A "purchase" is recorded on the
 * mock server's store side, which the mock server confirms after a delay, exactly like a real
 * purchase reaching api-blinger through RevenueCat. No money, no network.
 */
export function createMockBillingClient(store: MembershipStore, { latencyMs = 600 }: { latencyMs?: number } = {}): BillingClient & {
  setScenario(s: MockScenario): void;
  scenario(): MockScenario;
  /** Mock-only: simulate a store-side change for the current customer. */
  simulate(event: 'cancel' | 'uncancel' | 'billing_issue' | 'billing_resolved' | 'expire'): void;
} {
  let billingId: string | null = null;
  let scenario: MockScenario = 'success';
  const listeners = new Set<(e: StoreEntitlement | null) => void>();
  const wait = () => (latencyMs > 0 ? new Promise((r) => setTimeout(r, latencyMs)) : Promise.resolve());
  // The mock store writes straight to the mock server, so listeners only need a nudge.
  const notify = () => listeners.forEach((l) => l(null));
  const requireCustomer = () => {
    if (!billingId) throw new BillingError('configuration', 'Sign in before buying Blinger Plus.');
    return billingId;
  };

  return {
    kind: 'mock',
    async logIn(id) {
      billingId = id;
    },
    async logOut() {
      billingId = null;
    },
    async getPlans() {
      await wait();
      return toPlans(MOCK_PACKAGES, 'test');
    },
    async purchase(key) {
      const id = requireCustomer();
      await wait();
      const next = scenario;
      scenario = 'success';
      if (next === 'cancelled') return { status: 'cancelled' };
      if (next === 'pending') return { status: 'pending' };
      if (next === 'network_error') throw new BillingError('network', 'Can’t reach the store. Check your connection and try again.');
      if (next === 'store_error') throw new BillingError('store', 'The store had a problem. Nothing was charged; please try again in a moment.');
      try {
        store.storePurchase(id, PRODUCTS[key]);
      } catch {
        throw new BillingError('already_owned', 'This store account already has Blinger Plus. Try Restore purchases.');
      }
      notify();
      return { status: 'purchased' };
    },
    async restore() {
      const id = requireCustomer();
      await wait();
      return { restored: store.hasStorePurchase(id) };
    },
    async managementUrl() {
      return null;
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setScenario(s) {
      scenario = s;
    },
    scenario: () => scenario,
    simulate(event) {
      if (!billingId) return;
      store.storeEvent(billingId, event);
      notify();
    },
  };
}
