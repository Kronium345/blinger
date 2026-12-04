import type { Subscription } from '@/api';
import { MOCK_CATALOG } from '@/api/mock/membership-store';

import { statusLine } from '../status-line';

const sub = (over: Partial<Subscription>): Subscription => ({
  plan: 'plus',
  state: 'active',
  activeEntitlements: ['blinger_plus'],
  expiresAt: '2027-03-04T10:00:00.000Z',
  willRenew: true,
  lastVerifiedAt: '2026-12-04T10:00:00.000Z',
  stale: false,
  capabilities: MOCK_CATALOG.plus.capabilities,
  catalog: MOCK_CATALOG,
  ...over,
});

describe('membership status line', () => {
  it('describes each server state in plain words', () => {
    expect(statusLine(null)).toMatch(/Checking/);
    expect(statusLine(sub({}))).toMatch(/^Blinger Plus · renews on /);
    // The server has no "cancelled" state: still active, but won't renew.
    expect(statusLine(sub({ state: 'active', willRenew: false }))).toMatch(/until .* won’t renew/);
    expect(statusLine(sub({ state: 'billing_issue' }))).toBe('Blinger Plus · payment problem');
    expect(statusLine(sub({ state: 'grace_period' }))).toBe('Blinger Plus · payment problem');
    expect(statusLine(sub({ plan: 'free', state: 'expired' }))).toMatch(/^Blinger Free · Plus ended on /);
    expect(statusLine(sub({ plan: 'free', state: 'never_subscribed', expiresAt: null }))).toBe('Blinger Free');
  });

  it('says so when the server could not confirm the plan (503 PREMIUM_STATE_UNAVAILABLE)', () => {
    expect(statusLine(null, { unavailable: true })).toMatch(/Free features work as normal/);
  });
});
