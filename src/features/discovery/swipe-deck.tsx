import * as Haptics from 'expo-haptics';
import { Heart, X } from 'lucide-react-native';
import { useImperativeHandle, type Ref } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { GENDER_LABELS, type DiscoveryProfile, type SwipeDecision } from '@/api';
import { AppText } from '@/components/ui/text';
import { colors, iconSize, motion, radius, spacing } from '@/theme';

import type { CommonGround } from './common-ground';
import { ProfileCard } from './profile-card';
import { COMMIT_FRACTION, resolveSwipe, rotationFor } from './swipe-physics';

export type SwipeDeckHandle = {
  /** Fly the top card out as if swiped, then report the decision (used by the Like/Pass buttons). */
  swipe: (decision: SwipeDecision) => void;
};

type SwipeDeckProps = {
  profiles: DiscoveryProfile[];
  commonGroundFor: (profile: DiscoveryProfile) => CommonGround;
  onDecision: (profile: DiscoveryProfile, decision: SwipeDecision) => void;
  onSafety: (profile: DiscoveryProfile) => void;
  /** False when today's likes are used up: a like springs back and `onLikeBlocked` explains why. */
  canLike?: boolean;
  onLikeBlocked?: () => void;
  ref?: Ref<SwipeDeckHandle>;
};

const BEHIND_SCALE = 0.94;

/**
 * Original swipe deck: only the top card takes gestures; the next card waits behind and
 * grows as the top one leaves. Motion runs on the UI thread; the RN runtime only hears
 * about the committed decision. Like/Pass buttons and screen-reader actions do the same
 * thing as the gesture, so swiping is never required.
 */
export function SwipeDeck({ profiles, commonGroundFor, onDecision, onSafety, canLike = true, onLikeBlocked = () => {}, ref }: SwipeDeckProps) {
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  // Mirror of the top card's horizontal offset; drives the card waiting behind it.
  const topX = useSharedValue(0);

  const [top, next] = profiles;
  if (!top) return null;

  const commit = (decision: SwipeDecision) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onDecision(top, decision);
  };

  return (
    <View style={styles.deck}>
      {next ? (
        <BehindCard key={next.id} topX={topX} width={width}>
          <ProfileCard profile={next} commonGround={commonGroundFor(next)} />
        </BehindCard>
      ) : null}
      <TopCard
        key={top.id}
        ref={ref}
        topX={topX}
        width={width}
        reducedMotion={reducedMotion}
        canLike={canLike}
        onLikeBlocked={onLikeBlocked}
        onCommit={commit}
        accessibilityLabel={`${top.displayName}, ${top.age}${top.gender ? `, ${GENDER_LABELS[top.gender]}` : ''}, ${top.areaLabel}.${top.isFixture ? ' Fictional demo profile.' : ''}`}
      >
        <ProfileCard profile={top} commonGround={commonGroundFor(top)} onSafety={() => onSafety(top)} />
      </TopCard>
    </View>
  );
}

type TopCardProps = {
  topX: SharedValue<number>;
  width: number;
  reducedMotion: boolean;
  canLike: boolean;
  onLikeBlocked: () => void;
  onCommit: (decision: SwipeDecision) => void;
  accessibilityLabel: string;
  children: React.ReactNode;
  ref?: Ref<SwipeDeckHandle>;
};

function TopCard({ topX, width, reducedMotion, canLike, onLikeBlocked, onCommit, accessibilityLabel, children, ref }: TopCardProps) {
  // Each top card owns its offset, so a departing card stays off-screen until it unmounts.
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  // Set once a decision is committed, so a second gesture or button tap can't decide twice.
  const decided = useSharedValue(false);

  useAnimatedReaction(
    () => x.get(),
    (value) => topX.set(value),
  );

  const flyOut = (decision: SwipeDecision) => {
    'worklet';
    decided.set(true);
    const target = (decision === 'like' ? 1 : -1) * width * 1.4;
    x.set(
      withTiming(target, { duration: motion.swipeOutMs }, (finished) => {
        if (finished) scheduleOnRN(onCommit, decision);
      }),
    );
  };

  const decide = (decision: SwipeDecision) => {
    if (decided.get()) return;
    if (decision === 'like' && !canLike) {
      onLikeBlocked();
      return;
    }
    if (reducedMotion) {
      // Reduced motion: no fly-off, the next card simply replaces this one.
      decided.set(true);
      onCommit(decision);
      return;
    }
    flyOut(decision);
  };

  useImperativeHandle(ref, () => ({ swipe: decide }));

  const pan = usePanGesture({
    // Horizontal intent required, so taps inside the card (report/block) still work.
    activeOffsetX: [-10, 10],
    onUpdate: (e) => {
      'worklet';
      if (decided.get()) return;
      x.set(e.translationX);
      y.set(e.translationY * 0.4);
    },
    onDeactivate: (e) => {
      'worklet';
      if (decided.get()) return;
      const decision = resolveSwipe(e.translationX, e.velocityX, width);
      if (decision === 'like' && !canLike) {
        scheduleOnRN(onLikeBlocked);
      }
      if (decision && (decision === 'pass' || canLike)) {
        flyOut(decision);
      } else {
        x.set(withSpring(0, { ...motion.springSnapBack, velocity: e.velocityX }));
        y.set(withSpring(0, { ...motion.springSnapBack, velocity: e.velocityY }));
      }
    },
  });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.get() },
      { translateY: y.get() },
      { rotate: `${reducedMotion ? 0 : rotationFor(x.get(), width)}deg` },
    ],
  }));

  const threshold = width * COMMIT_FRACTION;
  const likeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.get(), [0, threshold], [0, 1], Extrapolation.CLAMP),
  }));
  const passStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.get(), [-threshold, 0], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[StyleSheet.absoluteFill, cardStyle]}
        accessible
        accessibilityLabel={accessibilityLabel}
        accessibilityHint="Use the Like and Pass buttons, or the actions menu."
        accessibilityActions={[
          { name: 'like', label: 'Like' },
          { name: 'pass', label: 'Pass' },
        ]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'like' || event.nativeEvent.actionName === 'pass') {
            decide(event.nativeEvent.actionName);
          }
        }}
      >
        {children}
        <Animated.View style={[styles.stamp, styles.stampLike, likeStyle]} pointerEvents="none">
          <Heart size={iconSize.md} color={colors.onLike} fill={colors.onLike} />
          <AppText variant="label" color="onLike">
            Like
          </AppText>
        </Animated.View>
        <Animated.View style={[styles.stamp, styles.stampPass, passStyle]} pointerEvents="none">
          <X size={iconSize.md} color={colors.textInverse} strokeWidth={3} />
          <AppText variant="label" color="textInverse">
            Pass
          </AppText>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

function BehindCard({ topX, width, children }: { topX: SharedValue<number>; width: number; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => {
    const progress = interpolate(Math.abs(topX.get()), [0, width * COMMIT_FRACTION], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: 0.6 + progress * 0.4,
      transform: [{ scale: BEHIND_SCALE + progress * (1 - BEHIND_SCALE) }],
    };
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  deck: { flex: 1 },
  stamp: {
    position: 'absolute',
    top: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  stampLike: { left: spacing.lg, backgroundColor: colors.like },
  stampPass: { right: spacing.lg + 52, backgroundColor: colors.pass },
});
