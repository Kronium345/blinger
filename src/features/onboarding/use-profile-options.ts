import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';

export const profileOptionsKey = ['profile-options'] as const;

/** Areas, interests, prompts, Terms version and limits from the server (GET /profiles/options). */
export function useProfileOptions() {
  const { api } = useSession();
  return useQuery({
    queryKey: profileOptionsKey,
    queryFn: () => api.me.options(),
    staleTime: 60 * 60_000,
  });
}
