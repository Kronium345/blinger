import { ApiError } from '@/api';

import { coachErrorMessage } from '../coach-errors';

describe('Spark Coach errors', () => {
  it('offers Plus only when it would help', () => {
    expect(coachErrorMessage(new ApiError('x', 429, 'AI_QUOTA')).upgrade).toBe(true);
    expect(coachErrorMessage(new ApiError('x', 403, 'PLUS_REQUIRED')).upgrade).toBe(true);
    expect(coachErrorMessage(new ApiError('x', 429, 'AI_DAILY_QUOTA')).upgrade).toBe(false);
    expect(coachErrorMessage(new ApiError('Bio is too long', 400, 'VALIDATION'))).toEqual({ message: 'Bio is too long', upgrade: false });
  });

  it('says nothing was charged for failures', () => {
    expect(coachErrorMessage(new ApiError('down', 503, 'AI_UNAVAILABLE')).message).toMatch(/Nothing was charged/);
    expect(coachErrorMessage(new Error('boom')).message).toMatch(/Nothing was charged/);
  });
});
