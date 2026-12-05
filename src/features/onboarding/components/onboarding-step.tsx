import { router, useCanGoBack } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { colors, iconSize, spacing, touchTarget } from '@/theme';

/** 8 steps before the profile is saved, plus "Add your photos" straight after (uploads need the profile). */
export const ONBOARDING_STEPS = 9;

type OnboardingStepProps = {
  step: number;
  title: string;
  intro?: string;
  children: ReactNode;
  continueLabel?: string;
  onContinue: () => void;
  /** Why Continue is disabled, shown above it (never a silently greyed-out button). */
  blockedReason?: string | null;
  loading?: boolean;
  /** An equal-weight alternative, e.g. "Skip". */
  secondary?: { label: string; onPress: () => void };
  error?: string | null;
};

/** One onboarding screen: progress, back, a heading, scrollable content and a sticky Continue. */
export function OnboardingStep({
  step,
  title,
  intro,
  children,
  continueLabel = 'Continue',
  onContinue,
  blockedReason,
  loading,
  secondary,
  error,
}: OnboardingStepProps) {
  // The hook, not router.canGoBack(), which can be stale when read during render.
  const canGoBack = useCanGoBack();
  return (
    <Screen edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.topBar}>
          {step > 1 && canGoBack ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} hitSlop={8} style={styles.back}>
              <ChevronLeft size={iconSize.lg} color={colors.text} />
              <AppText variant="label">Back</AppText>
            </Pressable>
          ) : (
            <View />
          )}
          <AppText variant="caption" color="textMuted" accessibilityLabel={`Step ${step} of ${ONBOARDING_STEPS}`}>
            Step {step} of {ONBOARDING_STEPS}
          </AppText>
        </View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <AppText variant="title">{title}</AppText>
          {intro ? <AppText color="textMuted">{intro}</AppText> : null}
          {children}
        </ScrollView>
        <View style={styles.footer}>
          {error ? (
            <AppText variant="caption" color="danger" accessibilityRole="alert">
              {error}
            </AppText>
          ) : blockedReason ? (
            <AppText variant="caption" color="textMuted" accessibilityLiveRegion="polite">
              {blockedReason}
            </AppText>
          ) : null}
          <Button label={continueLabel} onPress={onContinue} disabled={!!blockedReason} loading={loading} />
          {secondary ? <Button label={secondary.label} variant="outline" onPress={secondary.onPress} disabled={loading} /> : null}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: touchTarget,
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touchTarget,
    gap: spacing.xxs,
  },
  content: {
    gap: spacing.lg,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xl,
  },
  footer: { gap: spacing.sm, paddingVertical: spacing.md },
});
