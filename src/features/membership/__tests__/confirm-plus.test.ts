import type { Subscription } from '@/api';
import { MOCK_CATALOG } from '@/api/mock/membership-store';

import { confirmPlus } from '../confirm-plus';

const sub = (plan: 'free' | 'plus'): Subscription => ({
  plan,
  state: plan === 'plus' ? 'active' : 'never_subscribed',
  activeEntitlements: plan === 'plus' ? ['blinger_plus'] : [],
  expiresAt: null,
  willRenew: null,
  lastVerifiedAt: null,
  stale: false,
  capabilities: MOCK_CATALOG[plan].capabilities,
  catalog: MOCK_CATALOG,
});

const noSleep = jest.fn(() => Promise.resolve());

describe('confirmPlus', () => {
  beforeEach(() => noSleep.mockClear());

  it('returns at once when sync already confirms Plus', async () => {
    const get = jest.fn();
    await expect(confirmPlus({ sync: async () => sub('plus'), get, sleep: noSleep })).resolves.toMatchObject({ plan: 'plus' });
    expect(get).not.toHaveBeenCalled();
  });

  it('polls until the server confirms', async () => {
    const get = jest.fn().mockResolvedValueOnce(sub('free')).mockRejectedValueOnce(new Error('blip')).mockResolvedValueOnce(sub('plus'));
    const result = await confirmPlus({ sync: async () => sub('free'), get, sleep: noSleep, delays: [1, 2, 3, 4] });
    expect(result?.plan).toBe('plus');
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('gives up with null (still processing) instead of trusting the store', async () => {
    const get = jest.fn().mockResolvedValue(sub('free'));
    const result = await confirmPlus({ sync: () => Promise.reject(new Error('429')), get, sleep: noSleep, delays: [1, 2] });
    expect(result).toBeNull();
    expect(noSleep).toHaveBeenCalledTimes(2);
  });
});
