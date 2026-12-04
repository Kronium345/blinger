import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ChevronRight, HeartHandshake, RefreshCw, WifiOff } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import type { IcebreakerStatus, MatchSummary } from '@/api';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { useTabBarClearance } from '@/components/ui/tab-bar-clearance';
import { AppText } from '@/components/ui/text';
import { useSession } from '@/features/auth/session-provider';
import { ProfileArt } from '@/features/discovery/profile-art';
import { colors, iconSize, radius, spacing, touchTarget } from '@/theme';

import { LikesYou } from './likes-you';
import { matchKeys } from './match-keys';

/** Break the Ice status in words (never colour alone). */
export const ICEBREAKER_STATUS_LABELS: Record<IcebreakerStatus, string> = {
  your_turn: 'Your turn to break the ice',
  waiting: 'Waiting for them',
  revealed: 'You both answered',
};

export function MatchesScreen() {
  const clearance = useTabBarClearance();
  const { api, session } = useSession();
  const userId = session?.userId ?? 'signed-out';
  const [refreshing, setRefreshing] = useState(false);
  const matches = useInfiniteQuery({
    queryKey: matchKeys.list(userId),
    queryFn: ({ pageParam }) => api.matches.list(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  });
  const items = matches.data?.pages.flatMap((p) => p.items) ?? [];

  const onRefresh = async () => {
    setRefreshing(true);
    await matches.refetch().finally(() => setRefreshing(false));
  };

  let list;
  if (matches.isPending) {
    list = <ActivityIndicator color={colors.primary} accessibilityLabel="Loading matches" />;
  } else if (matches.isError && items.length === 0) {
    list = (
      <EmptyState
        icon={WifiOff}
        title="Can’t load your matches"
        message="Check your connection and try again."
        action={<Button label="Try again" variant="outline" icon={RefreshCw} onPress={() => matches.refetch()} />}
      />
    );
  } else if (items.length === 0) {
    list = (
      <EmptyState
        icon={HeartHandshake}
        title="No matches yet"
        message="When you and someone both like each other, you’ll find them here, with an optional Break the Ice question to get talking."
      />
    );
  } else {
    list = (
      <View style={styles.list}>
        <AppText variant="heading">Your matches</AppText>
        {items.map((m) => (
          <MatchRow key={m.matchId} match={m} />
        ))}
        {matches.hasNextPage ? (
          <Button
            label="Show more"
            variant="ghost"
            size="md"
            loading={matches.isFetchingNextPage}
            onPress={() => matches.fetchNextPage()}
          />
        ) : null}
      </View>
    );
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: clearance }]}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <AppText variant="title">Matches</AppText>
        <LikesYou />
        {list}
      </ScrollView>
    </Screen>
  );
}

function MatchRow({ match }: { match: MatchSummary }) {
  const { profile } = match;
  const status = ICEBREAKER_STATUS_LABELS[match.icebreaker.status];
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/matches/[matchId]', params: { matchId: match.matchId } })}
      accessibilityRole="button"
      accessibilityLabel={`${profile.displayName}, ${profile.age}, ${profile.areaLabel}. ${status}.`}
      accessibilityHint="Opens their profile and Break the Ice"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.avatar}>
        <ProfileArt seed={profile.illustration?.seed ?? 1} initial={profile.displayName.charAt(0)} />
      </View>
      <View style={styles.rowText}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {profile.displayName}, {profile.age}
        </AppText>
        <AppText variant="caption" color="textMuted" numberOfLines={1}>
          {profile.areaLabel}
        </AppText>
        <AppText variant="caption" color={match.icebreaker.status === 'your_turn' ? 'primary' : 'textMuted'}>
          {status}
        </AppText>
      </View>
      <ChevronRight size={iconSize.md} color={colors.textMuted} />
    </Pressable>
  );
}

const AVATAR = 56;

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingTop: spacing.md },
  list: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touchTarget,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.85 },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.surfaceMuted },
  rowText: { flex: 1, gap: spacing.xxs },
});
