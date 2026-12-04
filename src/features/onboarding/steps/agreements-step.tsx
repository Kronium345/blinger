import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { CheckboxRow } from '@/components/ui/checkbox-row';
import { AppText } from '@/components/ui/text';
import { colors, radius, spacing } from '@/theme';

import { OnboardingStep } from '../components/onboarding-step';
import { useOnboardingDraft } from '../onboarding-draft';

/** Blinger's community guidelines, accepted with the Terms (version from GET /profiles/options). */
export const COMMUNITY_GUIDELINES = [
  'Blinger is for adults aged 18 and over.',
  'Be yourself: real name or nickname, your own words, no impersonation.',
  'Respect everyone. No hate, harassment or comments about anyone’s race, hair or body.',
  'Nothing explicit, and no pressure to share photos or details.',
  'Keep contact details and links off your profile. Never ask for or send money.',
  'Report or block anyone who makes you uncomfortable. We review every report.',
];

export function AgreementsStep() {
  const { draft, update } = useOnboardingDraft();
  return (
    <OnboardingStep
      step={1}
      title="Welcome to Blinger"
      intro="Different roots. Real connections. A few ground rules first."
      onContinue={() => router.push('/onboarding/birthday')}
      blockedReason={draft.agreed ? null : 'Tick the box to agree before you continue.'}
    >
      <View style={styles.card}>
        <AppText variant="heading" accessibilityRole="header">
          Community guidelines
        </AppText>
        {COMMUNITY_GUIDELINES.map((line) => (
          <AppText key={line}>• {line}</AppText>
        ))}
      </View>
      <View style={styles.links}>
        <Button label="Read the Terms of Use" variant="ghost" size="md" onPress={() => router.push('/legal/terms')} />
        <Button label="Read the Privacy Policy" variant="ghost" size="md" onPress={() => router.push('/legal/privacy')} />
      </View>
      <CheckboxRow
        label="I agree to the Terms of Use and the community guidelines"
        checked={draft.agreed}
        onToggle={() => update({ agreed: !draft.agreed })}
      />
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
  links: { gap: spacing.xs },
});
