import { HeartHandshake } from 'lucide-react-native';
import { ScrollView, StyleSheet } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { spacing } from '@/theme';
import { useTabBarClearance } from '@/components/ui/tab-bar-clearance';

import { LikesYou } from './likes-you';

// Matches and chat arrive with api-blinger (matches, messages, Break the Ice prompts).
export function MatchesScreen() {
  const clearance = useTabBarClearance();
  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: clearance }]}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
      >
        <AppText variant="title">Matches</AppText>
        <LikesYou />
        <EmptyState
          icon={HeartHandshake}
          title="No matches yet"
          message="When you and someone both like each other, you’ll find them here, with an optional Break the Ice prompt to get talking."
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { gap: spacing.lg, paddingTop: spacing.md } });
