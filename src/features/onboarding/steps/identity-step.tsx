import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { IDENTITY_LABELS, type IdentityOption } from '@/api';
import { Button } from '@/components/ui/button';
import { CheckboxRow } from '@/components/ui/checkbox-row';
import { AppText } from '@/components/ui/text';
import { useSession } from '@/features/auth/session-provider';
import { colors, iconSize, radius, spacing } from '@/theme';

import { OnboardingStep } from '../components/onboarding-step';
import { useOnboardingDraft } from '../onboarding-draft';
import { useFinishOnboarding } from '../use-finish-onboarding';

/** What we tell members before they choose; keep in step with the consent version on the server. */
export const SELF_ID_EXPLANATION = [
  'It’s optional. Skipping changes nothing about how Blinger works for you.',
  'It’s never shown on your profile or to anyone else.',
  'It’s never used to rank, filter or match you, and never shared, or used in ads, analytics, notifications or Spark Coach.',
  'It helps us understand, in the future and only in totals, whether Blinger is reaching the communities it was made for.',
  'You can change it, or withdraw and delete it, any time in Profile › Privacy.',
];

export function IdentityStep() {
  const { api } = useSession();
  const { draft, update } = useOnboardingDraft();
  const { finish, saving, error } = useFinishOnboarding();
  const selfId = useQuery({
    queryKey: ['self-identification'],
    queryFn: () => api.me.getSelfIdentification(),
  });
  const options: IdentityOption[] = selfId.data?.options ?? ['black', 'redhead'];

  const toggle = (option: IdentityOption) =>
    update({
      identities: draft.identities.includes(option) ? draft.identities.filter((i) => i !== option) : [...draft.identities, option],
    });

  const chosen = draft.identities.length > 0;
  const consentVersion = selfId.data?.consentVersion;

  return (
    <OnboardingStep
      step={6}
      title="Optional: how you identify"
      intro="Blinger celebrates Black and redheaded communities and welcomes respectful adults of every background. You don’t need to answer this."
      continueLabel={chosen ? 'Save and finish' : 'Skip and finish'}
      onContinue={() => finish(draft, chosen && consentVersion ? { consentVersion } : null)}
      loading={saving}
      blockedReason={chosen && !consentVersion ? 'Loading…' : null}
      secondary={
        chosen
          ? {
              label: 'Skip this and finish',
              onPress: () => finish({ ...draft, identities: [] }, null),
            }
          : undefined
      }
      error={error?.message}
    >
      <View style={styles.card}>
        <View style={styles.cardTitle}>
          <ShieldCheck size={iconSize.md} color={colors.text} />
          <AppText variant="heading" accessibilityRole="header">
            Before you choose
          </AppText>
        </View>
        {SELF_ID_EXPLANATION.map((line) => (
          <AppText key={line}>• {line}</AppText>
        ))}
      </View>
      <View style={styles.options}>
        {options.map((option) => (
          <CheckboxRow
            key={option}
            label={IDENTITY_LABELS[option]}
            checked={draft.identities.includes(option)}
            onToggle={() => toggle(option)}
          />
        ))}
      </View>
      {chosen ? (
        <AppText variant="caption" color="textMuted">
          By saving, you give your explicit consent for Blinger to keep this answer for the purpose above. Choose both if both are true.
        </AppText>
      ) : null}
      {error?.fixAt ? (
        <Button label="Go back and fix it" variant="outline" size="md" onPress={() => router.navigate(error.fixAt as Href)} />
      ) : null}
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  cardTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  options: { gap: spacing.sm },
});
