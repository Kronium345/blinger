import { router } from 'expo-router';
import {
  BadgeCheck,
  EyeOff,
  FileText,
  Flag,
  HeartHandshake,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { CheckboxRow } from '@/components/ui/checkbox-row';
import { spacing } from '@/theme';

import { OnboardingStep } from '../components/onboarding-step';
import { PointCards, type Point } from '../components/point-cards';
import { useOnboardingDraft } from '../onboarding-draft';

/** Blinger's community guidelines, accepted with the Terms (version from GET /profiles/options). */
export const COMMUNITY_GUIDELINES: Point[] = [
  { icon: BadgeCheck, title: 'Adults only', body: 'Blinger is for people aged 18 and over.' },
  { icon: UserRound, title: 'Be yourself', body: 'Your real name or a nickname, in your own words. No pretending to be someone else.' },
  { icon: HeartHandshake, title: 'Respect everyone', body: 'No hate or harassment, and no comments about anyone’s race, hair or body.' },
  { icon: EyeOff, title: 'Keep it comfortable', body: 'Nothing explicit, and no pressure to share photos or details.' },
  { icon: LockKeyhole, title: 'Stay safe', body: 'Keep contact details and links off your profile. Never ask for or send money.' },
  { icon: Flag, title: 'Speak up', body: 'Report or block anyone who makes you uncomfortable. We review every report.' },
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
      <PointCards
        icon={ShieldCheck}
        title="Community guidelines"
        subtitle="What everyone on Blinger agrees to"
        points={COMMUNITY_GUIDELINES}
      />

      <View style={styles.links}>
        <Button
          label="Terms of Use"
          variant="outline"
          size="md"
          icon={FileText}
          style={styles.link}
          accessibilityLabel="Read the Terms of Use"
          onPress={() => router.push('/legal/terms')}
        />
        <Button
          label="Privacy Policy"
          variant="outline"
          size="md"
          icon={LockKeyhole}
          style={styles.link}
          accessibilityLabel="Read the Privacy Policy"
          onPress={() => router.push('/legal/privacy')}
        />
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
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  link: { flexGrow: 1, flexBasis: 140 },
});
