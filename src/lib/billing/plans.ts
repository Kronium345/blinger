import { BillingError, type BillingErrorKind, type BillingPlan, type PlanKey } from './types';

/** The minimum a RevenueCat package (or the mock's) needs to become a plan. */
export type StorePackageLike = {
  identifier: string;
  product: {
    identifier: string;
    priceString: string;
    pricePerMonthString?: string | null;
    /** ISO 8601 duration, e.g. P1M, P3M. */
    subscriptionPeriod?: string | null;
  };
};

export type StoreName = 'app_store' | 'play_store' | 'test';

const PACKAGE_KEYS: Record<string, PlanKey> = { $rc_monthly: 'monthly', $rc_three_month: 'quarterly' };

/** Months in an ISO 8601 period (P1M, P3M, P1Y, P12W …); null if it isn't whole months. */
export function periodMonthsFrom(period: string | null | undefined): number | null {
  const m = period?.match(/^P(\d+)([MY])$/);
  if (!m) return null;
  return Number(m[1]) * (m[2] === 'Y' ? 12 : 1);
}

const STORE_SETTINGS: Record<StoreName, string> = {
  app_store: 'your Apple Account subscriptions settings',
  play_store: 'Google Play subscriptions',
  test: 'your store’s subscription settings',
};

export function renewalTerms(billedLabel: string, store: StoreName) {
  return (
    `You’re charged ${billedLabel} when you confirm. It renews automatically at the same price ` +
    `until you cancel. Cancel any time in ${STORE_SETTINGS[store]} at least 24 hours before it ` +
    `renews; you keep Plus until the end of the period you’ve paid for. Prices include any applicable tax.`
  );
}

/**
 * Turns a store package into a plan. Only the two Blinger Plus packages are accepted, and every
 * figure shown is the store's own localized string: nothing is hardcoded or rounded here.
 */
export function toPlan(pkg: StorePackageLike, store: StoreName): BillingPlan | null {
  const key = PACKAGE_KEYS[pkg.identifier];
  const months = periodMonthsFrom(pkg.product.subscriptionPeriod) ?? (key === 'quarterly' ? 3 : key === 'monthly' ? 1 : null);
  if (!key || !months) return null;
  const periodLabel = months === 1 ? 'month' : `${months} months`;
  const billedLabel = `${pkg.product.priceString} every ${periodLabel}`;
  return {
    key,
    packageId: pkg.identifier,
    productId: pkg.product.identifier,
    price: pkg.product.priceString,
    periodLabel,
    periodMonths: months,
    billedLabel,
    perMonth: months > 1 ? (pkg.product.pricePerMonthString ?? null) : null,
    renewalTerms: renewalTerms(billedLabel, store),
  };
}

/** Plans in display order (monthly first), skipping anything unrecognised. */
export function toPlans(packages: StorePackageLike[], store: StoreName): BillingPlan[] {
  return packages
    .map((p) => toPlan(p, store))
    .filter((p): p is BillingPlan => p !== null)
    .sort((a, b) => a.periodMonths - b.periodMonths);
}

const MESSAGES: Record<BillingErrorKind, string> = {
  network: 'Can’t reach the store. Check your connection and try again.',
  store: 'The store had a problem. Nothing was charged; please try again in a moment.',
  not_allowed: 'Purchases aren’t allowed on this device or account.',
  unavailable: 'This plan isn’t available right now.',
  already_owned: 'This store account already has Blinger Plus. Try Restore purchases.',
  receipt_in_use: 'This purchase belongs to another Blinger account. Sign in to that account to use it.',
  configuration: 'Purchases aren’t set up in this build yet.',
  unknown: 'Something went wrong. Nothing was charged; please try again.',
};

/** RevenueCat PURCHASES_ERROR_CODE values ("0" … "25") to our error kinds. */
const CODE_KINDS: Record<string, BillingErrorKind> = {
  '2': 'store',
  '3': 'not_allowed',
  '4': 'store',
  '5': 'unavailable',
  '6': 'already_owned',
  '7': 'receipt_in_use',
  '8': 'store',
  '9': 'store',
  '10': 'network',
  '11': 'configuration',
  '12': 'store',
  '13': 'receipt_in_use',
  '16': 'store',
  '17': 'configuration',
  '19': 'not_allowed',
  '23': 'configuration',
};

export const PURCHASE_CANCELLED_CODE = '1';
export const PAYMENT_PENDING_CODE = '20';

export function billingErrorFor(code: string | null | undefined): BillingError {
  const kind = (code && CODE_KINDS[code]) || 'unknown';
  return new BillingError(kind, MESSAGES[kind]);
}

export function billingErrorMessage(kind: BillingErrorKind) {
  return MESSAGES[kind];
}
