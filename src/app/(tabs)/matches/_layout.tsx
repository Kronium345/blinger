import { Stack } from 'expo-router';

import { colors } from '@/theme';

export default function MatchesLayout() {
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
      <Stack.Screen name="[matchId]" options={{ title: 'Match' }} />
      <Stack.Screen name="chat/[matchId]" options={{ title: 'Chat' }} />
    </Stack>
  );
}
