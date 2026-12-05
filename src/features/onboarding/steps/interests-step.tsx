import { router } from 'expo-router';

import { InterestPicker } from '../components/interest-picker';
import { OnboardingStep } from '../components/onboarding-step';
import { useOnboardingDraft } from '../onboarding-draft';
import { interestCountError } from '../rules/interests';
import { useProfileOptions } from '../use-profile-options';

export function InterestsStep() {
  const { draft, update } = useOnboardingDraft();
  const { data: options } = useProfileOptions();
  const countError = options ? interestCountError(draft.interests.length + draft.customInterests.length, options.limits.interests) : null;
  const blocked = !options ? 'Loading…' : countError;

  return (
    <OnboardingStep
      step={6}
      title="What you’re into"
      intro="Common Ground shows people what you share. Pick what’s true for you."
      onContinue={() => router.push('/onboarding/about')}
      blockedReason={blocked}
    >
      {options ? (
        <>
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
