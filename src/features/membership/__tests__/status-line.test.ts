import type { Subscription } from '@/api';
import { MOCK_CATALOG } from '@/api/mock/membership-store';

import { statusLine } from '../status-line';

const sub = (over: Partial<Subscription>): Subscription => ({
  plan: 'plus',
  state: 'active',
  entitlementIds: ['blinger_plus'],
  expiresAt: '2027-03-04T10:00:00.000Z',
  willRenew: true,
  store: 'app_store',
  lastVerifiedAt: '2026-12-04T10:00:00.000Z',
  capabilities: MOCK_CATALOG.plus,
  catalog: MOCK_CATALOG,
  ...over,
});

describe('membership status line', () => {
  it('describes each server state in plain words', () => {
    expect(statusLine(null)).toMatch(/Checking/);
    expect(statusLine(sub({}))).toMatch(/^Blinger Plus · renews on /);
    expect(statusLine(sub({ state: 'cancelled', willRenew: false }))).toMatch(/until .* won’t renew/);
    expect(statusLine(sub({ state: 'billing_issue' }))).toBe('Blinger Plus · payment problem');
    expect(statusLine(sub({ plan: 'free', state: 'expired' }))).toMatch(/^Blinger Free · Plus ended on /);
    expect(statusLine(sub({ plan: 'free', state: 'none', expiresAt: null }))).toBe('Blinger Free');
    expect(statusLine(sub({ plan: 'free', state: 'unknown' }))).toMatch(/Free features work as normal/);
  });
});
