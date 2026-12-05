import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { Ban, ChartPie, CircleCheck, EyeOff, RotateCcw, ShieldCheck } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { IDENTITY_LABELS, type IdentityOption } from '@/api';
import { Button } from '@/components/ui/button';
import { CheckboxRow } from '@/components/ui/checkbox-row';
import { AppText } from '@/components/ui/text';
import { useSession } from '@/features/auth/session-provider';
import { spacing } from '@/theme';

import { OnboardingStep } from '../components/onboarding-step';
import { PointCards, type Point } from '../components/point-cards';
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

/** The same sentences as cards: titles and icons only added, so the consent text itself is unchanged. */
const SELF_ID_POINTS: Point[] = (
  [
    [CircleCheck, 'Completely optional'],
    [EyeOff, 'Never on your profile'],
    [Ban, 'Never used to match you'],
    [ChartPie, 'Only ever counted in totals'],
    [RotateCcw, 'Change or delete it any time'],
  ] as const
).map(([icon, title], i) => ({ icon, title, body: SELF_ID_EXPLANATION[i] }));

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
      step={8}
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
      <PointCards icon={ShieldCheck} title="Before you choose" subtitle="How your answer is used, and how it isn’t" points={SELF_ID_POINTS} />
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
  options: { gap: spacing.sm },
});
