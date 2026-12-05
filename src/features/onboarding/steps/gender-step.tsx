import { router } from 'expo-router';

import { AppText } from '@/components/ui/text';

import { GenderPicker } from '../components/gender-picker';
import { OnboardingStep } from '../components/onboarding-step';
import { useOnboardingDraft } from '../onboarding-draft';
import { useProfileOptions } from '../use-profile-options';

export function GenderStep() {
  const { draft, update } = useOnboardingDraft();
  const options = useProfileOptions();
  const blocked = !options.data
    ? 'Loading…'
    : !draft.gender
      ? 'Choose how you identify.'
      : !draft.showMe
        ? 'Choose who you’d like to see.'
        : null;

  return (
    <OnboardingStep
      step={4}
      title="About you and who you’d like to meet"
      intro="Blinger shows you to people who want to meet you, and them to you."
      onContinue={() => router.push('/onboarding/goals')}
      blockedReason={blocked}
    >
      {options.data ? (
        <GenderPicker options={options.data} gender={draft.gender} showMe={draft.showMe} onChange={update} />
      ) : (
        <AppText color="textMuted">{options.isError ? 'Couldn’t load the choices. Check your connection.' : 'Loading…'}</AppText>
      )}
    </OnboardingStep>
  );
}
