import { router } from 'expo-router';

import { AppText } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';

import { AreaPicker } from '../components/area-picker';
import { OnboardingStep } from '../components/onboarding-step';
import { useOnboardingDraft } from '../onboarding-draft';
import { displayNameError } from '../rules/profile-text';
import { useProfileOptions } from '../use-profile-options';

export function BasicsStep() {
  const { draft, update } = useOnboardingDraft();
  const options = useProfileOptions();
  const limits = options.data?.limits.displayName ?? { min: 2, max: 40 };
  const nameError = draft.displayName ? displayNameError(draft.displayName, limits) : null;
  const blocked = !draft.displayName.trim()
    ? 'Add the name you’d like people to see.'
    : nameError
      ? 'Check your name.'
      : !draft.areaId
        ? 'Choose your area.'
        : null;

  return (
    <OnboardingStep
      step={3}
      title="The basics"
      intro="Your first name or a nickname, and roughly where you are."
      onContinue={() => router.push('/onboarding/interests')}
      blockedReason={blocked}
    >
      <TextField
        label="Name to show"
        value={draft.displayName}
        onChangeText={(displayName) => update({ displayName })}
        maxLength={limits.max}
        autoCapitalize="words"
        autoComplete="given-name"
        error={nameError}
      />
      <AppText variant="heading" accessibilityRole="header">
        Your area
      </AppText>
      {options.data ? (
        <AreaPicker areas={options.data.areas} value={draft.areaId} onChange={(areaId) => update({ areaId })} />
      ) : (
        <AppText color="textMuted">{options.isError ? 'Couldn’t load the list. Check your connection.' : 'Loading areas…'}</AppText>
      )}
    </OnboardingStep>
  );
}
