import { createMockApi } from '../mock/mock-api';
import { DEMO_ME } from '../mock/fixtures';
import { createMembershipStore, MOCK_CATALOG, mockBillingIdFor } from '../mock/membership-store';
import { createProfileStore } from '../mock/profile-store';
import { ApiError } from '../types';

function clock(iso: string) {
  let t = new Date(iso).getTime();
  return {
    now: () => new Date(t),
    advance: (ms: number) => {
      t += ms;
    },
    set: (next: string) => {
      t = new Date(next).getTime();
    },
  };
}

const HOUR = 60 * 60 * 1000;

function setup(start = '2026-12-04T10:00:00Z') {
  const c = clock(start);
  const store = createMembershipStore({ now: c.now, confirmDelayMs: 3000 });
  let token: string | null = 'mock.alex.1';
  // FICTIONAL members who have already finished onboarding.
  const profileStore = createProfileStore(['demo-me', 'alex', 'sam'].map((id) => ({ ...DEMO_ME, id })));
  const api = createMockApi({
    latencyMs: 0,
    membership: store,
    getAccessToken: () => token,
    likedYou: new Set(['demo-01', 'demo-04']),
    profileStore,
  });
  const buyPlus = async (product: 'blinger_plus_monthly' | 'blinger_plus_quarterly' = 'blinger_plus_monthly') => {
    const { billingId } = await api.users.me();
    store.storePurchase(billingId, product);
    c.advance(3000);
    return billingId;
  };
  return {
    c,
    store,
    api,
    buyPlus,
    signInAs: (user: string | null) => (token = user ? `mock.${user}.1` : null),
    /** A sign-in from just now, as the server's recent-auth check for deletion needs. */
    signInFresh: (user: string) => (token = `mock.${user}.${Date.now()}`),
  };
}

const code = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return e instanceof ApiError ? `${e.status} ${e.code}` : 'other';
  }
  return 'ok';
};

describe('mock membership rules (backend spec §9–11)', () => {
  it('gives each account its own opaque billing ID, never the user ID', async () => {
    const { api, signInAs } = setup();
    const a = await api.users.me();
    signInAs('sam');
    const b = await api.users.me();
    expect(a.billingId).not.toBe(b.billingId);
    expect(a.billingId).not.toContain('alex');
    expect(a.billingId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(mockBillingIdFor('alex')).toBe(a.billingId);
  });

  it('starts free with server-configured capabilities and catalog', async () => {
    const { api } = setup();
    const sub = await api.subscriptions.get();
    expect(sub.plan).toBe('free');
    expect(sub.state).toBe('never_subscribed');
    expect(sub.capabilities).toEqual(MOCK_CATALOG.free.capabilities);
    expect(sub.catalog.plus.limits.likes.daily).toBe(75);
    expect(sub.stale).toBe(false);
  });

  it('only shows Plus once the purchase is confirmed server-side', async () => {
    const { api, store, c } = setup();
    const { billingId } = await api.users.me();
    store.storePurchase(billingId, 'blinger_plus_quarterly');
    expect((await api.subscriptions.sync()).plan).toBe('free'); // still processing
    c.advance(3000);
    const sub = await api.subscriptions.sync();
    expect(sub.plan).toBe('plus');
    expect(sub.state).toBe('active');
    expect(sub.activeEntitlements).toEqual(['blinger_plus']);
    expect(new Date(sub.expiresAt!).getUTCMonth()).toBe(2); // 4 Dec + 3 months = March
  });

  it('counts likes but not passes against the daily allowance, which resets at midnight UTC', async () => {
    const { api } = setup('2026-12-04T23:00:00Z');
    const limit = MOCK_CATALOG.free.limits.likes.daily!;
    const usage0 = await api.usage.get();
    expect(usage0.passesMetered).toBe(false);
    expect(usage0.quotas.likes.daily).toMatchObject({ limit, used: 0, remaining: limit, resetAt: '2026-12-05T00:00:00.000Z' });
    await api.likes.decide('demo-02', 'like');
    await api.likes.decide('demo-03', 'pass');
    expect((await api.usage.get()).quotas.likes.daily.used).toBe(1);
  });

  it('returns 429 QUOTA_EXCEEDED when the day’s likes are used, and resets the next UTC day', () => {
    const c = clock('2026-12-04T22:00:00Z');
    const store = createMembershipStore({ now: c.now });
    for (let i = 0; i < MOCK_CATALOG.free.limits.likes.daily!; i++) store.consumeLike('alex');
    expect(() => store.consumeLike('alex')).toThrow(
      expect.objectContaining({ status: 429, code: 'QUOTA_EXCEEDED', details: expect.objectContaining({ feature: 'likes', window: 'daily', limit: 25 }) }),
    );
    c.advance(2 * HOUR);
    expect(() => store.consumeLike('alex')).not.toThrow();
  });

  it('keeps today’s usage when upgrading and raises the ceiling', async () => {
    const { api, store, buyPlus } = setup();
    for (let i = 0; i < 25; i++) store.consumeLike('alex');
    await buyPlus();
    const usage = await api.usage.get();
    expect(usage.quotas.likes.daily).toMatchObject({ limit: 75, used: 25, remaining: 50 });
  });

  it('lets only Plus undo, only the last pass, within the daily undo limit', async () => {
    const { api, buyPlus } = setup();
    await api.likes.decide('demo-02', 'pass');
    expect(await code(api.likes.undo())).toBe('403 PLUS_REQUIRED');
    await buyPlus();
    const { profile } = await api.likes.undo();
    expect(profile.id).toBe('demo-02');
    const ids = (await api.discovery.getCandidates({ limit: 50 })).items.map((p) => p.id);
    expect(ids).toContain('demo-02');
    expect(await code(api.likes.undo())).toBe('422 NOTHING_TO_UNDO');
  });

  it('never undoes a pass on someone since blocked', async () => {
    const { api, buyPlus } = setup();
    await buyPlus();
    await api.likes.decide('demo-02', 'pass');
    await api.safety.block('demo-02');
    expect(await code(api.likes.undo())).toBe('422 NOTHING_TO_UNDO');
  });

  it('shows Free members an honest count of incoming likes and Plus members the profiles', async () => {
    const { api, buyPlus } = setup();
    const free = await api.likes.received();
    expect(free).toEqual({ count: 2, profiles: null });
    await buyPlus();
    const plus = await api.likes.received();
    expect(plus.count).toBe(2);
    expect(plus.profiles?.map((p) => p.id).sort()).toEqual(['demo-01', 'demo-04']);
  });

  it('shares one Spark Coach allowance across tools, per UTC month', async () => {
    const { api, c } = setup('2026-12-30T12:00:00Z');
    await api.ai.profileCoach({ bio: 'I like long walks.', interests: ['Hiking'], tone: 'warm' });
    await api.ai.conversationCoach({ context: 'They wrote: what are you up to this weekend?', sharedInterests: [] });
    // AI date ideas are Plus-only; a refused call is never charged.
    expect(await code(api.ai.datePlanner({ area: 'Bristol', budgetPerPerson: { amount: 30, currency: 'GBP' }, interests: ['Coffee'] }))).toBe(
      '403 PLUS_REQUIRED',
    );
    await api.ai.conversationCoach({ context: 'One more opener.', sharedInterests: ['Coffee'] });
    expect(await code(api.ai.profileCoach({ bio: 'Again', interests: [], tone: 'direct' }))).toBe('429 QUOTA_EXCEEDED');
    const usage = await api.usage.get();
    expect(usage.quotas.sparkCoach.monthly).toMatchObject({ limit: 3, used: 3, remaining: 0, resetAt: '2027-01-01T00:00:00.000Z' });
    c.set('2027-01-01T00:00:01Z');
    expect((await api.usage.get()).quotas.sparkCoach.monthly.remaining).toBe(3);
  });

  it('caps Plus at 8 Spark Coach requests per UTC day and does not charge failed requests', async () => {
    const { api, buyPlus } = setup();
    await buyPlus();
    expect(await code(api.ai.profileCoach({ bio: '   ', interests: [], tone: 'warm' }))).toBe('400 VALIDATION_ERROR');
    for (let i = 0; i < 8; i++) await api.ai.profileCoach({ bio: `Bio ${i}`, interests: [], tone: 'warm' });
    expect(await code(api.ai.profileCoach({ bio: 'one more', interests: [], tone: 'warm' }))).toBe('429 QUOTA_EXCEEDED');
    const usage = await api.usage.get();
    expect(usage.quotas.sparkCoach.monthly).toMatchObject({ limit: 40, used: 8 });
    expect(usage.quotas.sparkCoach.daily).toMatchObject({ limit: 8, remaining: 0 });
  });

  it('keeps Plus until expiry after cancelling, then drops to Free and keeps usage', async () => {
    const { api, store, buyPlus } = setup();
    const billingId = await buyPlus();
    store.storeEvent(billingId, 'cancel');
    let sub = await api.subscriptions.get();
    expect(sub).toMatchObject({ plan: 'plus', state: 'active', willRenew: false });
    await api.ai.profileCoach({ bio: 'Hi', interests: [], tone: 'warm' });
    store.storeEvent(billingId, 'expire');
    sub = await api.subscriptions.get();
    expect(sub).toMatchObject({ plan: 'free', state: 'expired' });
    expect((await api.usage.get()).quotas.sparkCoach.monthly).toMatchObject({ limit: 3, used: 1 });
    expect(await code(api.likes.undo())).toBe('403 PLUS_REQUIRED');
  });

  it('reports billing issues while access continues until expiry', async () => {
    const { api, store, buyPlus } = setup();
    const billingId = await buyPlus();
    store.storeEvent(billingId, 'billing_issue');
    expect(await api.subscriptions.get()).toMatchObject({ plan: 'plus', state: 'billing_issue' });
  });

  it('does not leak Plus or discovery state between accounts', async () => {
    const { api, buyPlus, signInAs } = setup();
    await buyPlus();
    await api.likes.decide('demo-02', 'pass');
    signInAs('sam');
    expect((await api.subscriptions.get()).plan).toBe('free');
    expect((await api.likes.received()).profiles).toBeNull();
    const ids = (await api.discovery.getCandidates({ limit: 50 })).items.map((p) => p.id);
    expect(ids).toContain('demo-02');
  });

  it('refuses a second purchase while Plus is active and renewing', async () => {
    const { store, buyPlus } = setup();
    const billingId = await buyPlus();
    expect(() => store.storePurchase(billingId, 'blinger_plus_monthly')).toThrow(expect.objectContaining({ code: 'ALREADY_SUBSCRIBED' }));
  });
});

describe('account deletion (DELETE /users/me)', () => {
  it('needs re-auth for provider accounts, then removes the member’s data and billing link', async () => {
    const { api, buyPlus, signInFresh } = setup();
    const oldBillingId = await buyPlus();
    await api.likes.decide('demo-02', 'pass');
    await api.safety.block('demo-03');
    expect(await code(api.users.deleteMe())).toBe('401 REAUTH_REQUIRED');
    signInFresh('alex');
    await api.users.deleteMe();

    // A later account with the same ID starts fresh: new billing ID, Free, full discovery.
    const { billingId } = await api.users.me();
    expect(billingId).not.toBe(oldBillingId);
    expect((await api.subscriptions.get()).plan).toBe('free');
    expect((await api.usage.get()).quotas.sparkCoach.monthly.used).toBe(0);
    // Its profile went too: it onboards again before discovery.
    expect(await code(api.discovery.getCandidates({}))).toBe('409 PROFILE_REQUIRED');
    await api.me.saveProfile({
      displayName: 'Alex',
      birthDate: '1994-02-01',
      areaId: 'leeds',
      goals: ['long-term'],
      gender: 'man',
      showMe: 'women',
      interests: ['Cooking', 'Hiking', 'Reading'],
      customInterests: [],
      bio: '',
      prompt: null,
      acceptAgreementVersion: '2026-12-04',
    });
    const ids = (await api.discovery.getCandidates({ limit: 50 })).items.map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(['demo-01', 'demo-03']));
  });

  it('lets demo sessions delete without signing in again and leaves other accounts alone', async () => {
    const { api, buyPlus, signInAs } = setup();
    await buyPlus(); // alex has Plus
    signInAs('demo-me');
    await api.users.deleteMe();
    signInAs('alex');
    expect((await api.subscriptions.get()).plan).toBe('plus');
  });
});
