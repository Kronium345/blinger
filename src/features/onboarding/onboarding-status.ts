import { ApiError } from '@/api';

/**
 * Where a signed-in member belongs:
 *  - `needed`: no profile yet (404 PROFILE_NOT_FOUND) → onboarding
 *  - `underage`: refused as under 18 (403 UNDERAGE) → the adults-only screen
 *  - `incomplete`: has a profile from before gender was asked → the required `profile/gender` step
 *  - `complete`: has a profile → the tabs
 *  - `error`: the profile couldn't be loaded (offline, server down) → retry screen, never onboarding
 */
export type OnboardingStatus = 'loading' | 'needed' | 'underage' | 'incomplete' | 'complete' | 'error';

export function onboardingStatusFrom(query: {
  isPending: boolean;
  isSuccess: boolean;
  error: unknown;
  data?: { gender: unknown; showMe: unknown } | undefined;
}): OnboardingStatus {
  if (query.isSuccess) return query.data && (!query.data.gender || !query.data.showMe) ? 'incomplete' : 'complete';
  const { error } = query;
  if (error instanceof ApiError) {
    if (error.status === 404 && error.code === 'PROFILE_NOT_FOUND') return 'needed';
    if (error.status === 403 && error.code === 'UNDERAGE') return 'underage';
  }
  if (query.isPending && !error) return 'loading';
  return 'error';
}

/** 404 and 403 are answers, not failures: retry only transient errors. */
export function shouldRetryProfile(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status < 500 && error.status !== 0) return false;
  return failureCount < 2;
}
