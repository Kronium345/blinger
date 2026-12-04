import { Stack } from 'expo-router';

import { colors } from '@/theme';

import { OnboardingDraftProvider } from './onboarding-draft';

export function OnboardingLayout() {
  return (
    <OnboardingDraftProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      />
    </OnboardingDraftProvider>
  );
}
