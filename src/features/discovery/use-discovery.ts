import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { HeartHandshake } from 'lucide-react-native';
import { useCallback } from 'react';

import type { DiscoveryProfile, Page, SwipeDecision } from '@/api';
import { useSession } from '@/features/auth/session-provider';
import { showBanner } from '@/lib/notifications/banner';

import { findCommonGround, type CommonGround } from './common-ground';

export const discoveryKeys = {
  me: ['me'] as const,
  deck: ['discovery', 'deck'] as const,
};

const PAGE_SIZE = 10;
/** Fetch more when this few cards are left. */
const REFILL_AT = 2;

/** Removes a profile from the cached deck (after a decision, block or report). */
export function useRemoveFromDeck() {
  const queryClient = useQueryClient();
  return useCallback(
    (profileId: string) =>
      queryClient.setQueryData<Page<DiscoveryProfile>>(discoveryKeys.deck, (page) =>
        page ? { ...page, items: page.items.filter((p) => p.id !== profileId) } : page,
      ),
    [queryClient],
  );
}

export function useDiscovery() {
  const { api } = useSession();
  const queryClient = useQueryClient();
  const removeFromDeck = useRemoveFromDeck();

  const me = useQuery({ queryKey: discoveryKeys.me, queryFn: () => api.me.getProfile() });
  const deck = useQuery({
    queryKey: discoveryKeys.deck,
    queryFn: () => api.discovery.getCandidates({ limit: PAGE_SIZE }),
  });

  const profiles = deck.data?.items ?? [];
  const { refetch } = deck;

  const decide = useMutation({
    mutationFn: ({ profile, decision }: { profile: DiscoveryProfile; decision: SwipeDecision }) =>
      api.likes.decide(profile.id, decision),
    onSuccess: (result, { profile }) => {
      if (result.matched) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        showBanner({ title: 'It’s mutual!', message: `You and ${profile.displayName} liked each other.`, icon: HeartHandshake });
      }
    },
    onError: () => {
      showBanner({ title: 'That didn’t save', message: 'Check your connection. The profile will come round again.' });
    },
    onSettled: () => {
      // The server drops decided profiles, so a refetch tops the deck up with fresh ones.
      const remaining = queryClient.getQueryData<Page<DiscoveryProfile>>(discoveryKeys.deck)?.items.length ?? 0;
      if (remaining <= REFILL_AT) refetch();
    },
  });

  const onDecision = useCallback(
    (profile: DiscoveryProfile, decision: SwipeDecision) => {
      // Optimistic: the card leaves now; the request follows.
      removeFromDeck(profile.id);
      decide.mutate({ profile, decision });
    },
    [decide, removeFromDeck],
  );

  const commonGroundFor = useCallback(
    (profile: DiscoveryProfile): CommonGround =>
      me.data ? findCommonGround(me.data, profile) : { sharedInterests: [], sharedGoals: [], summary: null },
    [me.data],
  );

  return {
    profiles,
    status: deck.status,
    isRefetching: deck.isFetching,
    error: deck.error,
    refetch,
    onDecision,
    commonGroundFor,
  };
}
