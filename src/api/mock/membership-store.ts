import { ApiError, type Capabilities, type Meter, type PlanCatalog, type PlanId, type Subscription, type SubscriptionState, type Usage } from '../types';

/**
 * In-memory stand-in for api-blinger's subscription, usage and quota services
 * (backend spec §9–11). Same rules as the server will apply:
 *  - RevenueCat (here: `storeTruth`) is billing truth; the server snapshot only changes on sync,
 *    and a new purchase is visible to sync only after a confirmation delay (webhook / provider lag).
 *  - Days are UTC days; the Spark Coach allowance is per UTC calendar month, shared by all tools.
 *  - Upgrading raises the ceiling without resetting usage; downgrading keeps usage and blocks new
 *    premium actions. Passes are unlimited. Undo only reverses the last pass.
 */

/** Mirrors api-blinger's `plans.ts` (PLAN_VERSION 2026-12-04.1). Change both together. */
const LIMITS = {
  free: { likes: { daily: 25 }, undo: { daily: 0 }, sparkCoach: { monthly: 3 } },
  plus: { likes: { daily: 75 }, undo: { daily: 5 }, sparkCoach: { monthly: 40, daily: 8 } },
} as const;

export const capabilitiesFor = (plan: PlanId): Capabilities => ({
  incomingLikesList: plan === 'plus',
  undoLastPass: plan === 'plus',
  expandedCuratedQueue: plan === 'plus',
  aiDatePlanner: plan === 'plus',
  sparkCoach: true,
});

export const MOCK_CATALOG: PlanCatalog = {
  planVersion: '2026-12-04.1',
  free: { limits: LIMITS.free, capabilities: capabilitiesFor('free') },
  plus: { limits: LIMITS.plus, capabilities: capabilitiesFor('plus') },
};

const quota = (message: string, feature: 'likes' | 'undo' | 'ai', window: 'daily' | 'monthly', limit: number, resetAt: Date) =>
  new ApiError(message, 429, 'QUOTA_EXCEEDED', { feature, window, limit, resetAt: resetAt.toISOString() });

export type StoreProductId = 'blinger_plus_monthly' | 'blinger_plus_quarterly';
const PERIOD_MONTHS: Record<StoreProductId, number> = { blinger_plus_monthly: 1, blinger_plus_quarterly: 3 };

/** What the store/RevenueCat knows about a billing ID. */
type StoreRecord = {
  productId: StoreProductId;
  expiresAt: Date;
  willRenew: boolean;
  billingIssue: boolean;
  /** Before this time a sync still sees the previous state (simulated confirmation lag). */
  visibleAt: Date;
};

type MemberRecord = {
  billingId: string;
  snapshot: Pick<Subscription, 'state' | 'expiresAt' | 'willRenew' | 'lastVerifiedAt'> & { plusUntil: Date | null };
  likes: { day: string; used: number };
  undo: { day: string; used: number };
  ai: { month: string; used: number; day: string; usedToday: number };
  lastPass: string | null;
};

type StoreOptions = {
  now?: () => Date;
  /** How long after a purchase the server can confirm it (ms). */
  confirmDelayMs?: number;
};

const dayKey = (d: Date) => d.toISOString().slice(0, 10);
const monthKey = (d: Date) => d.toISOString().slice(0, 7);
const nextUtcDay = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1));
const nextUtcMonth = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
const addMonths = (d: Date, months: number) => {
  const r = new Date(d);
  r.setUTCMonth(r.getUTCMonth() + months);
  return r;
};

const meter = (limit: number, used: number, resetAt: Date): Meter => ({
  limit,
  used,
  remaining: Math.max(0, limit - used),
  resetAt: resetAt.toISOString(),
});

/** Deterministic, opaque-looking billing UUID for a fictional mock user (never the user ID itself). */
export function mockBillingIdFor(userId: string) {
  let h = 2166136261;
  for (const ch of `billing:${userId}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, '0');
  const a = hex(h);
  const b = hex(Math.imul(h, 2654435761));
  const c = hex(Math.imul(h ^ 0x5bd1e995, 40503));
  return `${a}-${b.slice(0, 4)}-4${b.slice(5, 8)}-a${c.slice(1, 4)}-${c}${a.slice(0, 4)}`;
}

export function createMembershipStore({ now = () => new Date(), confirmDelayMs = 2500 }: StoreOptions = {}) {
  const members = new Map<string, MemberRecord>();
  const storeTruth = new Map<string, StoreRecord>();
  // Deleted accounts: a later account with the same mock user ID gets a new billing ID, like a
  // new account on the server, so it never inherits the deleted account's subscription.
  const generation = new Map<string, number>();

  function member(userId: string): MemberRecord {
    let m = members.get(userId);
    if (!m) {
      const t = now();
      m = {
        billingId: mockBillingIdFor(generation.get(userId) ? `${userId}#${generation.get(userId)}` : userId),
        snapshot: { state: 'never_subscribed', expiresAt: null, willRenew: null, lastVerifiedAt: null, plusUntil: null },
        likes: { day: dayKey(t), used: 0 },
        undo: { day: dayKey(t), used: 0 },
        ai: { month: monthKey(t), used: 0, day: dayKey(t), usedToday: 0 },
        lastPass: null,
      };
      members.set(userId, m);
    }
    // Roll UTC windows forward.
    const t = now();
    if (m.likes.day !== dayKey(t)) m.likes = { day: dayKey(t), used: 0 };
    if (m.undo.day !== dayKey(t)) m.undo = { day: dayKey(t), used: 0 };
    if (m.ai.month !== monthKey(t)) m.ai = { month: monthKey(t), used: 0, day: dayKey(t), usedToday: 0 };
    if (m.ai.day !== dayKey(t)) m.ai = { ...m.ai, day: dayKey(t), usedToday: 0 };
    // Webhooks and periodic reconciliation keep the server snapshot current without the app asking.
    reconcile(m);
    return m;
  }

  /** Premium is granted only while a verified snapshot says so and its expiry has not passed. */
  function planOf(m: MemberRecord): PlanId {
    const until = m.snapshot.plusUntil;
    return until && until.getTime() > now().getTime() ? 'plus' : 'free';
  }

  function stateOf(m: MemberRecord): SubscriptionState {
    if (m.snapshot.state === 'never_subscribed') return 'never_subscribed';
    return planOf(m) === 'plus' ? m.snapshot.state : 'expired';
  }

  /** Server-side reconciliation with "RevenueCat": the only way the snapshot changes. */
  function reconcile(m: MemberRecord) {
    const truth = storeTruth.get(m.billingId);
    const t = now();
    if (!truth || truth.visibleAt.getTime() > t.getTime()) return;
    const active = truth.expiresAt.getTime() > t.getTime();
    let state: SubscriptionState;
    if (!active) state = 'expired';
    else if (truth.billingIssue) state = 'billing_issue';
    // Cancelled-but-paid-up is `active` with willRenew false, as on the server.
    else state = 'active';
    m.snapshot = {
      state,
      expiresAt: truth.expiresAt.toISOString(),
      willRenew: truth.willRenew,
      lastVerifiedAt: t.toISOString(),
      plusUntil: active ? truth.expiresAt : null,
    };
  }

  function subscription(userId: string): Subscription {
    const m = member(userId);
    const plan = planOf(m);
    return {
      plan,
      state: stateOf(m),
      activeEntitlements: plan === 'plus' ? ['blinger_plus'] : [],
      expiresAt: m.snapshot.expiresAt,
      willRenew: m.snapshot.willRenew,
      lastVerifiedAt: m.snapshot.lastVerifiedAt,
      stale: false,
      capabilities: capabilitiesFor(plan),
      catalog: MOCK_CATALOG,
    };
  }

  function usage(userId: string): Usage {
    const m = member(userId);
    const plan = planOf(m);
    const limits = LIMITS[plan];
    const t = now();
    const daily = 'daily' in limits.sparkCoach ? limits.sparkCoach.daily : undefined;
    return {
      planVersion: MOCK_CATALOG.planVersion,
      plan,
      premiumState: stateOf(m),
      passesMetered: false,
      quotas: {
        likes: { daily: meter(limits.likes.daily, m.likes.used, nextUtcDay(t)) },
        undo: { daily: meter(limits.undo.daily, m.undo.used, nextUtcDay(t)) },
        sparkCoach: {
          monthly: meter(limits.sparkCoach.monthly, m.ai.used, nextUtcMonth(t)),
          ...(daily !== undefined ? { daily: meter(daily, m.ai.usedToday, nextUtcDay(t)) } : {}),
        },
      },
      capabilities: capabilitiesFor(plan),
    };
  }

  return {
    billingIdFor: (userId: string) => member(userId).billingId,
    /** DELETE /users/me: drops usage, undo and the billing link. Store records stay with the store. */
    forget(userId: string) {
      members.delete(userId);
      generation.set(userId, (generation.get(userId) ?? 0) + 1);
    },
    subscription,
    usage,
    /** POST /subscriptions/sync (member() already reconciles; the server also calls RevenueCat here). */
    sync: (userId: string) => subscription(userId),
    /** Called before recording a like; throws 429 QUOTA_EXCEEDED when the day's allowance is used up. */
    consumeLike(userId: string) {
      const m = member(userId);
      const limit = LIMITS[planOf(m)].likes.daily;
      if (m.likes.used >= limit) {
        throw quota('You have reached your limit for now.', 'likes', 'daily', limit, nextUtcDay(now()));
      }
      m.likes.used += 1;
    },
    recordPass(userId: string, targetId: string) {
      member(userId).lastPass = targetId;
    },
    clearLastPass(userId: string, targetId?: string) {
      const m = member(userId);
      if (!targetId || m.lastPass === targetId) m.lastPass = null;
    },
    /** POST /likes/undo: returns the profile ID to restore. Plan check first, as on the server. */
    undo(userId: string): string {
      const m = member(userId);
      const limit = LIMITS[planOf(m)].undo.daily;
      if (limit === 0) throw new ApiError('This is a Blinger Plus feature.', 403, 'PLUS_REQUIRED', { feature: 'undo' });
      if (m.undo.used >= limit) throw quota('You have reached your limit for now.', 'undo', 'daily', limit, nextUtcDay(now()));
      if (!m.lastPass) throw new ApiError('There is no pass to bring back.', 422, 'NOTHING_TO_UNDO');
      m.undo.used += 1;
      const target = m.lastPass;
      m.lastPass = null;
      return target;
    },
    /** 403 unless the member's plan includes this capability (checked server-side on every call). */
    requireCapability(userId: string, capability: keyof Capabilities) {
      if (!capabilitiesFor(planOf(member(userId)))[capability]) {
        throw new ApiError('This is a Blinger Plus feature.', 403, 'PLUS_REQUIRED');
      }
    },
    canSeeIncomingLikes: (userId: string) => capabilitiesFor(planOf(member(userId))).incomingLikesList,
    /** Checks the shared Spark Coach allowance (monthly first); call `commitAi` only after a valid result. */
    reserveAi(userId: string) {
      const m = member(userId);
      const limits = LIMITS[planOf(m)].sparkCoach;
      const t = now();
      if (m.ai.used >= limits.monthly) throw quota('You have reached your limit for now.', 'ai', 'monthly', limits.monthly, nextUtcMonth(t));
      if ('daily' in limits && m.ai.usedToday >= limits.daily) {
        throw quota('You have reached your limit for now.', 'ai', 'daily', limits.daily, nextUtcDay(t));
      }
    },
    commitAi(userId: string) {
      const m = member(userId);
      m.ai.used += 1;
      m.ai.usedToday += 1;
    },

    // --- Store side (mock RevenueCat / App Store / Play), keyed by billing ID -------------
    storePurchase(billingId: string, productId: StoreProductId) {
      const t = now();
      const existing = storeTruth.get(billingId);
      if (existing && existing.expiresAt.getTime() > t.getTime() && existing.willRenew) {
        throw new ApiError('You already have Blinger Plus.', 409, 'ALREADY_SUBSCRIBED');
      }
      storeTruth.set(billingId, {
        productId,
        expiresAt: addMonths(t, PERIOD_MONTHS[productId]),
        willRenew: true,
        billingIssue: false,
        visibleAt: new Date(t.getTime() + confirmDelayMs),
      });
    },
    /**
     * Mock-only stand-in for RevenueCat's webhook: mirrors what the real SDK reports for this
     * customer (Test Store in a development build) into the mock server's store records.
     */
    mirrorStore(billingId: string, entitlement: { productId: string; expiresAt: string | null; willRenew: boolean; billingIssue: boolean } | null) {
      if (!entitlement) {
        const r = storeTruth.get(billingId);
        if (r) {
          r.expiresAt = new Date(now().getTime() - 1);
          r.visibleAt = now();
        }
        return;
      }
      const t = now();
      const productId = (entitlement.productId.startsWith('blinger_plus_quarterly') ? 'blinger_plus_quarterly' : 'blinger_plus_monthly') as StoreProductId;
      storeTruth.set(billingId, {
        productId,
        expiresAt: entitlement.expiresAt ? new Date(entitlement.expiresAt) : addMonths(t, PERIOD_MONTHS[productId]),
        willRenew: entitlement.willRenew,
        billingIssue: entitlement.billingIssue,
        visibleAt: new Date(t.getTime() + confirmDelayMs),
      });
    },
    hasStorePurchase: (billingId: string) => {
      const r = storeTruth.get(billingId);
      return !!r && r.expiresAt.getTime() > now().getTime();
    },
    /** Simulate store-side changes (cancel renewal, billing issue, expiry, renew). */
    storeEvent(billingId: string, event: 'cancel' | 'uncancel' | 'billing_issue' | 'billing_resolved' | 'expire') {
      const r = storeTruth.get(billingId);
      if (!r) return;
      const t = now();
      if (event === 'cancel') r.willRenew = false;
      if (event === 'uncancel') r.willRenew = true;
      if (event === 'billing_issue') r.billingIssue = true;
      if (event === 'billing_resolved') r.billingIssue = false;
      if (event === 'expire') {
        r.expiresAt = new Date(t.getTime() - 1);
        r.willRenew = false;
      }
      r.visibleAt = t;
    },
  };
}

export type MembershipStore = ReturnType<typeof createMembershipStore>;
