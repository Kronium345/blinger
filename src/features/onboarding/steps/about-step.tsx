import { router } from 'expo-router';

import { AppText } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';

import { OnboardingStep } from '../components/onboarding-step';
import { PromptPicker } from '../components/prompt-picker';
import { useOnboardingDraft } from '../onboarding-draft';
import { freeTextError } from '../rules/profile-text';
import { useProfileOptions } from '../use-profile-options';

export function AboutStep() {
  const { draft, update } = useOnboardingDraft();
  const { data: options } = useProfileOptions();
  const bioMax = options?.limits.bio.max ?? 500;
  const answerMax = options?.limits.promptAnswer.max ?? 300;
  const bioError = freeTextError(draft.bio, bioMax);
  const promptError = draft.prompt ? freeTextError(draft.prompt.answer, answerMax) : null;
  const hasAnything = draft.bio.trim() || draft.prompt?.answer.trim();

  return (
    <OnboardingStep
      step={7}
      title="In your words"
      intro="Optional, but it gives people something to talk about. You can add or change this later."
      continueLabel={hasAnything ? 'Continue' : 'Skip for now'}
      onContinue={() => router.push('/onboarding/identity')}
      blockedReason={bioError || promptError ? 'Check the highlighted text.' : null}
    >
      <TextField
        label="About you"
        value={draft.bio}
        onChangeText={(bio) => update({ bio })}
        multiline
        maxLength={bioMax}
        error={bioError}
      />
      <AppText variant="heading" accessibilityRole="header">
        A prompt
      </AppText>
      {options ? <PromptPicker options={options} value={draft.prompt} onChange={(prompt) => update({ prompt })} /> : null}
    </OnboardingStep>
  );
}
