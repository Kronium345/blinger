import { router } from 'expo-router';
import { Sparkles } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/text';
import { useMembership } from '@/features/membership/use-membership';
import { colors, iconSize, radius, spacing } from '@/theme';

const resetDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });

/** The shared Spark Coach allowance, straight from the server's usage numbers. */
export function AllowanceCard({ compact = false }: { compact?: boolean }) {
  const { usage, isPlus } = useMembership();
  if (!usage) return null;
  const { ai } = usage;
  const pct = ai.limit > 0 ? Math.min(1, ai.used / ai.limit) : 1;

  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={`Spark Coach: ${ai.remaining} of ${ai.limit} requests left this month. Resets ${resetDate(ai.resetAt)}.`}
    >
      <View style={styles.head}>
        <Sparkles size={iconSize.md} color={colors.primary} />
        <AppText variant="bodyStrong" style={styles.flex}>
          {ai.remaining} of {ai.limit} requests left
        </AppText>
        <AppText variant="caption" color="textMuted">
          Resets {resetDate(ai.resetAt)}
        </AppText>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct * 100}%` }]} />
      </View>
      {ai.daily ? (
        <AppText variant="caption" color="textMuted">
          {ai.daily.remaining} of {ai.daily.limit} left today
        </AppText>
      ) : null}
      {!usage.aiAvailable ? (
        <AppText variant="caption" color="danger">
          Spark Coach is unavailable right now. Nothing will be charged.
        </AppText>
      ) : null}
      {!isPlus && !compact ? (
        <Button
          label="More requests with Blinger Plus"
          variant="ghost"
          size="md"
          onPress={() => router.push({ pathname: '/paywall', params: { reason: 'coach' } })}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.primary },
});
