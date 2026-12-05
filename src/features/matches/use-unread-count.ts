import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';

import { badgeText } from './chat-logic';
import { matchKeys } from './match-keys';

/** Conversations with an unread message, for the Matches tab badge. Polled every 30 s, foreground only. */
export function useUnreadBadge(): string | null {
  const { api, session } = useSession();
  const userId = session?.userId ?? 'signed-out';
  const unread = useQuery({
    queryKey: matchKeys.unread(userId),
    queryFn: () => api.matches.unreadCount(),
    enabled: !!session,
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
  return badgeText(unread.data ?? 0);
}
