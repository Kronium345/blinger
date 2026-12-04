import { router } from 'expo-router';

import { AppText } from '@/components/ui/text';

import { GoalPicker } from '../components/goal-picker';
import { InterestPicker } from '../components/interest-picker';
import { OnboardingStep } from '../components/onboarding-step';
import { useOnboardingDraft } from '../onboarding-draft';
import { interestCountError } from '../rules/interests';
import { useProfileOptions } from '../use-profile-options';

export function InterestsStep() {
  const { draft, update } = useOnboardingDraft();
  const { data: options } = useProfileOptions();
  const countError = options ? interestCountError(draft.interests.length + draft.customInterests.length, options.limits.interests) : null;
  const blocked = !options ? 'Loading…' : draft.goals.length === 0 ? 'Pick at least one thing you’re looking for.' : countError;

  return (
    <OnboardingStep
      step={4}
      title="What you’re into"
      intro="Common Ground shows people what you share. Pick what’s true for you."
      onContinue={() => router.push('/onboarding/about')}
      blockedReason={blocked}
    >
      {options ? (
        <>
          <AppText variant="heading" accessibilityRole="header">
            Looking for
          </AppText>
          <GoalPicker goals={options.goals} value={draft.goals} onChange={(goals) => update({ goals })} />
          <InterestPicker
            options={options}
            interests={draft.interests}
            customInterests={draft.customInterests}
            onChange={(next) => update(next)}
          />
        </>
      ) : null}
    </OnboardingStep>
  );
}
