import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { HeartHandshake, Undo2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';

import { ApiError, quotaDetails, type DiscoveryProfile, type Page, type SwipeDecision, type Usage } from '@/api';
import { useSession } from '@/features/auth/session-provider';
import { matchKeys } from '@/features/matches/match-keys';
import { membershipKeys } from '@/features/membership/membership-provider';
import { useMembership } from '@/features/membership/use-membership';
import { showBanner } from '@/lib/notifications/banner';

import { findCommonGround, type CommonGround } from './common-ground';
import { allInterests } from '@/features/onboarding/rules/interests';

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

/** Puts a profile back on top of the deck (undo, or a like the server refused). */
function usePutBackOnDeck() {
  const queryClient = useQueryClient();
  return useCallback(
    (profile: DiscoveryProfile) =>
      queryClient.setQueryData<Page<DiscoveryProfile>>(discoveryKeys.deck, (page) =>
        page ? { ...page, items: [profile, ...page.items.filter((p) => p.id !== profile.id)] } : { items: [profile], nextCursor: null },
      ),
    [queryClient],
  );
}

const resetTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

export function useDiscovery() {
  const { api, session } = useSession();
  const userId = session?.userId ?? 'signed-out';
  const queryClient = useQueryClient();
  const removeFromDeck = useRemoveFromDeck();
  const putBack = usePutBackOnDeck();
  const { usage, subscription } = useMembership();
  // The last pass in this session, so Undo can be offered right after it.
  const [lastPass, setLastPass] = useState<DiscoveryProfile | null>(null);

  const me = useQuery({ queryKey: discoveryKeys.me, queryFn: () => api.me.getProfile() });
  const deck = useQuery({
    queryKey: discoveryKeys.deck,
    queryFn: () => api.discovery.getCandidates({ limit: PAGE_SIZE }),
  });

  const profiles = deck.data?.items ?? [];
  const { refetch } = deck;
  // Unknown usage (still loading, offline) never blocks a like: the server has the final say.
  const likesMeter = usage?.quotas.likes.daily ?? null;
  const likesLeft = likesMeter?.remaining ?? null;
  const canLike = likesLeft === null || likesLeft > 0;

  const adjustLikes = useCallback(
    (delta: number) =>
      queryClient.setQueryData<Usage>(membershipKeys.usage(userId), (u) => {
        if (!u) return u;
        const m = u.quotas.likes.daily;
        const daily = { ...m, used: m.used + delta, remaining: Math.max(0, m.remaining - delta) };
        return { ...u, quotas: { ...u.quotas, likes: { daily } } };
      }),
    [queryClient, userId],
  );

  const explainLikeLimit = useCallback(
    (fromServer?: { limit: number; resetAt: string } | null) => {
      const limit = fromServer?.limit ?? likesMeter?.limit;
      const resetAt = fromServer?.resetAt ?? likesMeter?.resetAt;
      showBanner({
        title: 'That’s today’s likes',
        message: `You’ve used ${limit ? `all ${limit}` : 'today’s'} likes. More at ${resetAt ? resetTime(resetAt) : 'midnight UTC'}. Passing is unlimited.`,
      });
    },
    [likesMeter],
  );

  const decide = useMutation({
    mutationFn: ({ profile, decision }: { profile: DiscoveryProfile; decision: SwipeDecision }) =>
      api.likes.decide(profile.id, decision),
    onSuccess: (result, { profile }) => {
      if (result.matched) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        showBanner({ title: 'It’s mutual!', message: `You and ${profile.displayName} liked each other.`, icon: HeartHandshake });
        queryClient.invalidateQueries({ queryKey: matchKeys.list(userId) });
      }
    },
    onError: (error, { profile, decision }) => {
      // The server refused: the card comes back so nothing is silently lost.
      putBack(profile);
      if (decision === 'pass') setLastPass(null);
      const quota = quotaDetails(error);
      if (quota?.feature === 'likes') {
        explainLikeLimit(quota);
      } else if (error instanceof ApiError && error.status === 404) {
        // Gone, blocked or deleted since the deck loaded: drop it rather than bring it back.
        removeFromDeck(profile.id);
      } else {
        showBanner({ title: 'That didn’t save', message: 'Check your connection and try again.' });
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: membershipKeys.usage(userId) });
      // Liking someone who liked you makes a match, so "Likes you" on the Matches tab must recount.
      queryClient.invalidateQueries({ queryKey: membershipKeys.received(userId) });
      // The server drops decided profiles, so a refetch tops the deck up with fresh ones.
      const remaining = queryClient.getQueryData<Page<DiscoveryProfile>>(discoveryKeys.deck)?.items.length ?? 0;
      if (remaining <= REFILL_AT) refetch();
    },
  });

  const onDecision = useCallback(
    (profile: DiscoveryProfile, decision: SwipeDecision) => {
      // Optimistic: the card leaves now; the request follows.
      removeFromDeck(profile.id);
      if (decision === 'like') adjustLikes(1);
      setLastPass(decision === 'pass' ? profile : null);
      decide.mutate({ profile, decision });
    },
    [adjustLikes, decide, removeFromDeck],
  );

  const undo = useMutation({
    mutationFn: () => api.likes.undo(),
    onSuccess: ({ profile }) => {
      putBack(profile);
      setLastPass(null);
      showBanner({ title: 'Brought back', message: `${profile.displayName} is back on top.`, icon: Undo2 });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'PLUS_REQUIRED') {
        router.push({ pathname: '/paywall', params: { reason: 'undo' } });
        return;
      }
      setLastPass(null);
      const quota = quotaDetails(error);
      showBanner({
        title: 'Can’t undo that',
        message: quota
          ? `You’ve used today’s ${quota.limit} undos. More at ${resetTime(quota.resetAt)}.`
          : error instanceof ApiError && error.code === 'NOTHING_TO_UNDO'
            ? 'That profile isn’t available to bring back.'
            : 'Please try again.',
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: membershipKeys.usage(userId) });
      queryClient.invalidateQueries({ queryKey: membershipKeys.received(userId) });
    },
  });

  const onUndo = useCallback(() => {
    // Free members see what Undo is part of; the server re-checks the plan either way.
    if (!subscription?.capabilities.undoLastPass) {
      router.push({ pathname: '/paywall', params: { reason: 'undo' } });
      return;
    }
    undo.mutate();
  }, [subscription, undo]);

  const commonGroundFor = useCallback(
    (profile: DiscoveryProfile): CommonGround =>
      me.data ? findCommonGround({ goals: me.data.goals, interests: allInterests(me.data) }, profile) : { sharedInterests: [], sharedGoals: [], summary: null },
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
    canLike,
    likesLeft,
    likeLimit: likesMeter?.limit ?? null,
    onLikeBlocked: () => explainLikeLimit(),
    canUndo: lastPass !== null,
    undoing: undo.isPending,
    onUndo,
  };
}
