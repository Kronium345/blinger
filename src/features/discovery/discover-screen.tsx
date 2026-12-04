import { router } from 'expo-router';
import { Heart, RefreshCw, SearchX, WifiOff, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import type { DiscoveryProfile } from '@/api';
import { BlingerBrandHeader } from '@/components/brand/blinger-brand-header';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { colors, elevation, motion, radius, spacing } from '@/theme';

import { SwipeDeck, type SwipeDeckHandle } from './swipe-deck';
import { useDiscovery } from './use-discovery';

export function DiscoverScreen() {
  const { profiles, status, isRefetching, refetch, onDecision, commonGroundFor } = useDiscovery();
  const deck = useRef<SwipeDeckHandle>(null);

  const openSafety = (profile: DiscoveryProfile) =>
    router.push({ pathname: '/safety/[profileId]', params: { profileId: profile.id, name: profile.displayName } });

  let content;
  if (status === 'pending') {
    content = (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading profiles" />
      </View>
    );
  } else if (status === 'error' && profiles.length === 0) {
    content = (
      <EmptyState
        icon={WifiOff}
        title="Can’t load profiles"
        message="Check your connection and try again."
        action={<Button label="Try again" icon={RefreshCw} onPress={() => refetch()} />}
      />
    );
  } else if (profiles.length === 0) {
    content = (
      <EmptyState
        icon={SearchX}
        title="You’re all caught up"
        message="That’s everyone for now. New people join every day, so check back soon."
        action={<Button label="Refresh" variant="outline" icon={RefreshCw} loading={isRefetching} onPress={() => refetch()} />}
      />
    );
  } else {
    content = (
      <>
        <View style={styles.deck}>
          <SwipeDeck ref={deck} profiles={profiles} commonGroundFor={commonGroundFor} onDecision={onDecision} onSafety={openSafety} />
        </View>
        <View style={styles.actions}>
          <ActionButton label="Pass" icon="pass" onPress={() => deck.current?.swipe('pass')} />
          <ActionButton label="Like" icon="like" onPress={() => deck.current?.swipe('like')} />
        </View>
      </>
    );
  }

  return (
    <Screen>
      <View style={styles.header}>
        <BlingerBrandHeader />
      </View>
      {content}
    </Screen>
  );
}

/** Large round Like/Pass buttons: equivalent to swiping, with text labels (never icon or colour alone). */
function ActionButton({ label, icon, onPress }: { label: string; icon: 'like' | 'pass'; onPress: () => void }) {
  const [pressed, setPressed] = useState(false);
  const like = icon === 'like';
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      accessibilityRole="button"
      accessibilityLabel={label}
      pressRetentionOffset={16}
      style={styles.actionWrap}
    >
      <Animated.View style={[styles.action, like ? styles.likeButton : styles.passButton, pressed && styles.pressed]}>
        {like ? (
          <Heart size={30} color={colors.onLike} fill={colors.onLike} />
        ) : (
          <X size={30} color={colors.pass} strokeWidth={2.75} />
        )}
      </Animated.View>
      <AppText variant="label" color={like ? 'like' : 'text'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { paddingVertical: spacing.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  deck: { flex: 1 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xxxl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  actionWrap: { alignItems: 'center', gap: spacing.xs },
  action: {
    width: 68,
    height: 68,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ scale: 1 }],
    transitionProperty: 'transform',
    transitionDuration: `${motion.press.durationMs}ms`,
    ...elevation.raised,
  },
  likeButton: { backgroundColor: colors.like },
  passButton: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.pass },
  pressed: { transform: [{ scale: 0.94 }] },
});
