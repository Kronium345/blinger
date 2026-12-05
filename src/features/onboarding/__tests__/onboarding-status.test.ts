import { ApiError } from '@/api';

import { onboardingStatusFrom, shouldRetryProfile } from '../onboarding-status';

const state = (over: Partial<{ isPending: boolean; isSuccess: boolean; error: unknown }>) => ({
  isPending: false,
  isSuccess: false,
  error: null,
  ...over,
});

describe('onboarding status', () => {
  it('maps the profile response to where the member belongs', () => {
    expect(onboardingStatusFrom(state({ isPending: true }))).toBe('loading');
    expect(onboardingStatusFrom(state({ isSuccess: true }))).toBe('complete');
    expect(onboardingStatusFrom({ ...state({ isSuccess: true }), data: { gender: 'woman', showMe: 'men' } })).toBe('complete');
    // Profiles from before gender was asked get that one step before the tabs.
    expect(onboardingStatusFrom({ ...state({ isSuccess: true }), data: { gender: null, showMe: null } })).toBe('incomplete');
    expect(onboardingStatusFrom(state({ error: new ApiError('x', 404, 'PROFILE_NOT_FOUND') }))).toBe('needed');
    expect(onboardingStatusFrom(state({ error: new ApiError('x', 403, 'UNDERAGE') }))).toBe('underage');
  });

  it('never sends someone to onboarding because the network failed', () => {
    expect(onboardingStatusFrom(state({ error: new ApiError('x', 0, 'NETWORK') }))).toBe('error');
    expect(onboardingStatusFrom(state({ error: new ApiError('x', 503, 'SERVICE_UNAVAILABLE') }))).toBe('error');
    expect(onboardingStatusFrom(state({ error: new ApiError('x', 404, 'NOT_FOUND') }))).toBe('error');
  });

  it('retries only transient failures', () => {
    expect(shouldRetryProfile(0, new ApiError('x', 404, 'PROFILE_NOT_FOUND'))).toBe(false);
    expect(shouldRetryProfile(0, new ApiError('x', 503, 'SERVICE_UNAVAILABLE'))).toBe(true);
    expect(shouldRetryProfile(2, new ApiError('x', 503, 'SERVICE_UNAVAILABLE'))).toBe(false);
  });
});
