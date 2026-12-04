import { Platform } from 'react-native';
import type Purchases from 'react-native-purchases';
import type { CustomerInfo, PurchasesPackage } from 'react-native-purchases';

import { billingErrorFor, PAYMENT_PENDING_CODE, PURCHASE_CANCELLED_CODE, toPlans, type StoreName } from './plans';
import { BillingError, type BillingClient, type BillingPlan, type PlanKey, type StoreEntitlement } from './types';

type PurchasesModule = typeof Purchases;

const LOG_OUT_ANONYMOUS_CODE = '22';
const PLUS_ENTITLEMENT = 'blinger_plus';

/** Public SDK key for this platform. Store keys win; the Test Store key covers development. */
export function revenueCatKey(): { key: string; store: StoreName } | null {
  const test = process.env.EXPO_PUBLIC_REVENUECAT_TEST_KEY || null;
  const ios = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || null;
  const android = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY || null;
  if (Platform.OS === 'ios' && ios) return { key: ios, store: 'app_store' };
  if (Platform.OS === 'android' && android) return { key: android, store: 'play_store' };
  if (test) return { key: test, store: 'test' };
  return null;
}

const errorCode = (e: unknown) => (e && typeof e === 'object' && 'code' in e ? String((e as { code: unknown }).code) : null);

/**
 * RevenueCat adapter (react-native-purchases). Needs a development build: the native module is
 * not in Expo Go. Loaded lazily so Expo Go and web never touch it. Configured once, with the
 * server-issued billing UUID as app user ID; never with an email or the internal user ID, and no
 * subscriber attributes are set (backend spec §10).
 */
export function createRevenueCatClient(): BillingClient {
  const config = revenueCatKey();
  let sdk: PurchasesModule | null = null;
  let configured = false;
  let packages = new Map<PlanKey, PurchasesPackage>();
  const listeners = new Set<(e: StoreEntitlement | null) => void>();
  const onInfo = (info: CustomerInfo) => {
    const active = info.entitlements.active[PLUS_ENTITLEMENT];
    const entitlement: StoreEntitlement | null = active
      ? {
          productId: active.productIdentifier,
          expiresAt: active.expirationDate,
          willRenew: active.willRenew,
          billingIssue: active.billingIssueDetectedAt !== null,
        }
      : null;
    listeners.forEach((l) => l(entitlement));
  };

  function load(): PurchasesModule {
    if (!config) throw new BillingError('configuration', 'Purchases aren’t set up in this build yet.');
    if (!sdk) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      sdk = (require('react-native-purchases') as { default: PurchasesModule }).default;
    }
    return sdk;
  }

  async function ensureConfigured(billingId?: string) {
    const Purchases = load();
    if (!configured) {
      if (__DEV__) await Purchases.setLogLevel(Purchases.LOG_LEVEL.DEBUG);
      Purchases.configure({ apiKey: config!.key, appUserID: billingId ?? null });
      Purchases.addCustomerInfoUpdateListener(onInfo);
      configured = true;
    }
    return Purchases;
  }

  return {
    kind: 'revenuecat',
    async logIn(billingId) {
      const wasConfigured = configured;
      const Purchases = await ensureConfigured(billingId);
      // logIn switches customers on account change and is a no-op for the same ID.
      if (wasConfigured) await Purchases.logIn(billingId);
      packages = new Map();
    },
    async logOut() {
      if (!configured || !sdk) return;
      packages = new Map();
      try {
        await sdk.logOut();
      } catch (e) {
        // Already anonymous: nothing to forget.
        if (errorCode(e) !== LOG_OUT_ANONYMOUS_CODE) throw e;
      }
    },
    async getPlans(): Promise<BillingPlan[]> {
      const Purchases = await ensureConfigured();
      try {
        const offerings = await Purchases.getOfferings();
        const current = offerings.current;
        const available = current?.availablePackages ?? [];
        packages = new Map();
        const plans = toPlans(available, config!.store);
        for (const plan of plans) {
          const pkg = available.find((p) => p.identifier === plan.packageId);
          if (pkg) packages.set(plan.key, pkg);
        }
        return plans;
      } catch (e) {
        throw billingErrorFor(errorCode(e));
      }
    },
    async purchase(key) {
      const Purchases = await ensureConfigured();
      const pkg = packages.get(key);
      if (!pkg) throw new BillingError('unavailable', 'This plan isn’t available right now.');
      try {
        const { customerInfo } = await Purchases.purchasePackage(pkg);
        onInfo(customerInfo);
        return { status: 'purchased' };
      } catch (e) {
        const code = errorCode(e);
        if (code === PURCHASE_CANCELLED_CODE) return { status: 'cancelled' };
        if (code === PAYMENT_PENDING_CODE) return { status: 'pending' };
        throw billingErrorFor(code);
      }
    },
    async restore() {
      const Purchases = await ensureConfigured();
      try {
        const info = await Purchases.restorePurchases();
        onInfo(info);
        return { restored: PLUS_ENTITLEMENT in info.entitlements.active };
      } catch (e) {
        throw billingErrorFor(errorCode(e));
      }
    },
    async managementUrl() {
      const Purchases = await ensureConfigured();
      try {
        return (await Purchases.getCustomerInfo()).managementURL;
      } catch {
        return null;
      }
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
