import { ApiError } from '@/api';

import { coachErrorMessage } from '../coach-errors';

const quota = (window: 'daily' | 'monthly') =>
  new ApiError('limit', 429, 'QUOTA_EXCEEDED', { feature: 'ai', window, limit: 3, resetAt: '2027-01-01T00:00:00.000Z' });

describe('Spark Coach errors', () => {
  it('offers Plus only when it would help', () => {
    expect(coachErrorMessage(quota('monthly')).upgrade).toBe(true);
    expect(coachErrorMessage(quota('monthly'), { isPlus: true }).upgrade).toBe(false);
    expect(coachErrorMessage(quota('daily')).upgrade).toBe(false);
    expect(coachErrorMessage(new ApiError('x', 403, 'PLUS_REQUIRED')).upgrade).toBe(true);
    expect(coachErrorMessage(new ApiError('x', 400, 'VALIDATION_ERROR')).upgrade).toBe(false);
  });

  it('says nothing was charged for failures', () => {
    for (const code of ['FEATURE_DISABLED', 'CONTENT_REJECTED', 'PREMIUM_STATE_UNAVAILABLE', 'NETWORK']) {
      expect(coachErrorMessage(new ApiError('x', 503, code)).message).toMatch(/Nothing was charged/);
    }
    expect(coachErrorMessage(new Error('boom')).message).toMatch(/Nothing was charged/);
  });
});
