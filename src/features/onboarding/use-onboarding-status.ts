import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';

import { onboardingStatusFrom, shouldRetryProfile } from './onboarding-status';

/** Shared with every screen that reads the member's own profile. */
export const myProfileKey = ['me'] as const;

export function useOnboardingStatus() {
  const { status, api } = useSession();
  const query = useQuery({
    queryKey: myProfileKey,
    queryFn: () => api.me.getProfile(),
    enabled: status === 'signed-in',
    retry: shouldRetryProfile,
    staleTime: 5 * 60_000,
  });
  return {
    onboarding: status === 'signed-in' ? onboardingStatusFrom(query) : ('loading' as const),
    retry: () => query.refetch(),
  };
}
