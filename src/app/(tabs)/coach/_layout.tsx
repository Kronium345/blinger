import { Stack } from 'expo-router';

import { colors } from '@/theme';

export default function CoachLayout() {
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text },
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="profile-studio" options={{ title: 'Profile Studio' }} />
      <Stack.Screen name="conversation" options={{ title: 'Conversation Coach' }} />
      <Stack.Screen name="date-studio" options={{ title: 'Date Studio' }} />
    </Stack>
  );
}
