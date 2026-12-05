import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Ban, Check, Flag, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { REPORT_REASON_LABELS, type ReportReason } from '@/api';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/text';
import { useSession } from '@/features/auth/session-provider';
import { useRemoveFromDeck } from '@/features/discovery/use-discovery';
import { matchKeys } from '@/features/matches/match-keys';
import { membershipKeys } from '@/features/membership/membership-provider';
import { showBanner } from '@/lib/notifications/banner';
import { colors, iconSize, radius, spacing, touchTarget } from '@/theme';

const REASONS = Object.keys(REPORT_REASON_LABELS) as ReportReason[];

/**
 * Report / block sheet, reachable from every discovery card and every match (AGENTS.md › Safety).
 * Both actions remove the person from discovery straight away.
 */
export function SafetySheet() {
  const { profileId, name, messageId } = useLocalSearchParams<{ profileId: string; name?: string; messageId?: string }>();
  const { api, session } = useSession();
  const userId = session?.userId ?? 'signed-out';
  const queryClient = useQueryClient();
  const removeFromDeck = useRemoveFromDeck();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const who = name ?? 'this person';

  const done = (title: string, message: string) => {
    removeFromDeck(profileId);
    // Blocking (and reporting, which blocks) ends any match with them.
    queryClient.invalidateQueries({ queryKey: matchKeys.all(userId) });
    queryClient.invalidateQueries({ queryKey: membershipKeys.received(userId) });
    showBanner({ title, message, icon: ShieldCheck });
    router.back();
  };
  const failed = () => showBanner({ title: 'That didn’t go through', message: 'Please try again.' });

  const report = useMutation({
    mutationFn: async (r: ReportReason) => {
      // A reported message (and up to 10 before it) is kept with the report for review.
      await api.safety.report({ targetId: profileId, reason: r, ...(messageId ? { messageId } : {}) });
      // Reporting also blocks, so the reporter never sees them again.
      await api.safety.block(profileId);
    },
    onSuccess: () => done('Thanks for telling us', `We’ll review it. You won’t see ${who} again.`),
    onError: failed,
  });

  const block = useMutation({
    mutationFn: () => api.safety.block(profileId),
    onSuccess: () => done('Blocked', `You won’t see ${who} again, and they won’t see you.`),
    onError: failed,
  });

  const busy = report.isPending || block.isPending;

  return (
    <SafeAreaView edges={['bottom']} style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="title">Report or block {name ?? ''}</AppText>
        <AppText variant="body" color="textMuted">
          They won’t be told. If someone is in immediate danger, contact the emergency services.
        </AppText>

        <AppText variant="overline" color="textMuted" style={styles.section}>
          WHAT’S WRONG?
        </AppText>
        <View accessibilityRole="radiogroup" style={styles.reasons}>
          {REASONS.map((r) => {
            const selected = reason === r;
            return (
              <Pressable
                key={r}
                onPress={() => setReason(r)}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                style={[styles.reason, selected && styles.reasonSelected]}
              >
                <AppText variant="body" style={styles.flex}>
                  {REPORT_REASON_LABELS[r]}
                </AppText>
                {selected ? <Check size={iconSize.md} color={colors.primary} strokeWidth={3} /> : null}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.actions}>
          <Button
            label="Report and block"
            icon={Flag}
            disabled={!reason || busy}
            loading={report.isPending}
            onPress={() => reason && report.mutate(reason)}
          />
          <Button label="Just block" variant="outline" icon={Ban} disabled={busy} loading={block.isPending} onPress={() => block.mutate()} />
          <Button label="Cancel" variant="ghost" disabled={busy} onPress={() => router.back()} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.screen, gap: spacing.sm },
  flex: { flex: 1 },
  section: { marginTop: spacing.lg },
  reasons: { gap: spacing.xs },
  reason: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  reasonSelected: { borderColor: colors.primary },
  actions: { gap: spacing.md, marginTop: spacing.xl },
});
