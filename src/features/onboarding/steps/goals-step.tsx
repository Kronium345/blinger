import { router } from 'expo-router';

import { AppText } from '@/components/ui/text';

import { GoalCards } from '../components/goal-cards';
import { OnboardingStep } from '../components/onboarding-step';
import { useOnboardingDraft } from '../onboarding-draft';
import { useProfileOptions } from '../use-profile-options';

export function GoalsStep() {
  const { draft, update } = useOnboardingDraft();
  const options = useProfileOptions();
  const blocked = !options.data ? 'Loading…' : draft.goals.length === 0 ? 'Pick at least one.' : null;

  return (
    <OnboardingStep
      step={5}
      title="What are you looking for?"
      intro="Pick everything that fits. Your goals lead your card, so people know where you stand."
      onContinue={() => router.push('/onboarding/interests')}
      blockedReason={blocked}
    >
      {options.data ? (
        <GoalCards goals={options.data.goals} value={draft.goals} onChange={(goals) => update({ goals })} />
      ) : (
        <AppText color="textMuted">{options.isError ? 'Couldn’t load the choices. Check your connection.' : 'Loading…'}</AppText>
      )}
    </OnboardingStep>
  );
}
