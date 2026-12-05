import { NativeTabs } from 'expo-router/native-tabs';

import { useUnreadBadge } from '@/features/matches/use-unread-count';
import { usePhotoStepPrompt } from '@/features/photos/use-photo-step-prompt';
import { colors } from '@/theme';

/** Platform tab bar (UITabBarController / Material bottom navigation). Tab switches don't animate. */
export default function TabsLayout() {
  const badge = useUnreadBadge();
  usePhotoStepPrompt();
  return (
    <NativeTabs
      backgroundColor={colors.background}
      tintColor={colors.primary}
      iconColor={colors.textMuted}
      indicatorColor={colors.surfaceMuted}
      labelStyle={{ color: colors.textMuted, selected: { color: colors.text } }}
      badgeBackgroundColor={colors.primary}
      badgeTextColor={colors.onPrimary}
    >
      <NativeTabs.Trigger name="discover">
        <NativeTabs.Trigger.Label>Discover</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'sparkles', selected: 'sparkles' }} md="auto_awesome" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="matches">
        <NativeTabs.Trigger.Label>Matches</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'heart', selected: 'heart.fill' }} md="favorite" />
        {/* Unread conversations; the count is in the tab's accessibility label too. */}
        <NativeTabs.Trigger.Badge hidden={!badge}>{badge ?? undefined}</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="coach">
        <NativeTabs.Trigger.Label>Coach</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'wand.and.stars', selected: 'wand.and.stars' }} md="tips_and_updates" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
