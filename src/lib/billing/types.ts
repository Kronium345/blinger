/**
 * Billing port. The app talks to the store only through this, so the real RevenueCat SDK
 * (native development builds) and the mock (Expo Go, web, demo sessions, tests) are
 * interchangeable. Nothing here decides access: api-blinger does (`/subscriptions/me`).
 */

export type PlanKey = 'monthly' | 'quarterly';

/** A purchasable plan, with every user-facing figure taken from the store. */
export type BillingPlan = {
  key: PlanKey;
  /** RevenueCat package identifier, e.g. $rc_monthly. */
  packageId: string;
  productId: string;
  /** Localized price exactly as the store formats it, e.g. "£19.99". */
  price: string;
  /** "month" | "3 months" */
  periodLabel: string;
  periodMonths: number;
  /** Full amount taken at each renewal, e.g. "£19.99 every 3 months". */
  billedLabel: string;
  /** Store-computed monthly equivalent for multi-month plans, e.g. "£6.66", else null. */
  perMonth: string | null;
  /** Plain-English renewal and cancellation terms for this plan. */
  renewalTerms: string;
};

export type PurchaseOutcome =
  /** The store took the payment; the server still has to confirm it. */
  | { status: 'purchased' }
  /** The member closed the store sheet. Not an error. */
  | { status: 'cancelled' }
  /** Waiting for approval (Ask to Buy, Play pending payment). No access yet. */
  | { status: 'pending' };

export type BillingErrorKind =
  | 'network'
  | 'store'
  | 'not_allowed'
  | 'unavailable'
  | 'already_owned'
  | 'receipt_in_use'
  | 'configuration'
  | 'unknown';

export class BillingError extends Error {
  constructor(
    readonly kind: BillingErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'BillingError';
  }
}

/** What the store says about Blinger Plus for the current customer (display/bridging only). */
export type StoreEntitlement = {
  productId: string;
  expiresAt: string | null;
  willRenew: boolean;
  billingIssue: boolean;
};

export interface BillingClient {
  readonly kind: 'revenuecat' | 'mock';
  /** Identify the store customer as the server-issued billing UUID (account switch included). */
  logIn(billingId: string): Promise<void>;
  /** Forget the customer on sign-out, so the next account never sees this one's purchases. */
  logOut(): Promise<void>;
  getPlans(): Promise<BillingPlan[]>;
  purchase(key: PlanKey): Promise<PurchaseOutcome>;
  /** Re-links existing store purchases to the current customer. */
  restore(): Promise<{ restored: boolean }>;
  /** Store page where the member manages or cancels the subscription. */
  managementUrl(): Promise<string | null>;
  /**
   * Fires when the store reports a change (purchase, renewal, cancellation, another device).
   * Never used to grant access: it only prompts the app to ask api-blinger again.
   */
  onChange(listener: (entitlement: StoreEntitlement | null) => void): () => void;
}
