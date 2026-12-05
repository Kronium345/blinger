import { Tabs } from 'expo-router/js-tabs';
import { CircleUser, Heart, Sparkles, WandSparkles } from 'lucide-react-native';

import { useUnreadBadge } from '@/features/matches/use-unread-count';
import { usePhotoStepPrompt } from '@/features/photos/use-photo-step-prompt';
import { colors, iconSize } from '@/theme';

/**
 * Web preview only. NativeTabs' web panel doesn't give its screen a height, which
 * collapses full-height layouts like the swipe deck, so web uses the JS tab bar.
 * iOS and Android use the platform tab bar in _layout.tsx.
 */
export default function TabsLayout() {
  const badge = useUnreadBadge();
  usePhotoStepPrompt();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'none',
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.background, borderTopColor: colors.border },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="discover" options={{ title: 'Discover', tabBarIcon: ({ color }) => <Sparkles size={iconSize.lg} color={color} /> }} />
      <Tabs.Screen
        name="matches"
        options={{
          title: 'Matches',
          tabBarIcon: ({ color }) => <Heart size={iconSize.lg} color={color} />,
          tabBarBadge: badge ?? undefined,
          tabBarBadgeStyle: { backgroundColor: colors.primary, color: colors.onPrimary },
          tabBarAccessibilityLabel: badge ? `Matches, ${badge} unread` : 'Matches',
        }}
      />
      <Tabs.Screen name="coach" options={{ title: 'Coach', tabBarIcon: ({ color }) => <WandSparkles size={iconSize.lg} color={color} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ color }) => <CircleUser size={iconSize.lg} color={color} /> }} />
    </Tabs>
  );
}
