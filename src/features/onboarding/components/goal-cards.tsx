import { Coffee, Compass, Heart, Users, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { GOAL_LABELS, type RelationshipGoal } from '@/api';
import { spacing } from '@/theme';

import { ChoiceCard } from './choice-card';

const GOAL_ICONS: Record<RelationshipGoal, LucideIcon> = {
  'long-term': Heart,
  'something-casual': Coffee,
  'new-friends': Users,
  'figuring-it-out': Compass,
};

const GOAL_DESCRIPTIONS: Record<RelationshipGoal, string> = {
  'long-term': 'Someone to build a life with.',
  'something-casual': 'Dates and good company, no pressure.',
  'new-friends': 'People to share what you love with.',
  'figuring-it-out': 'Open to seeing where things go.',
};

/** The goals step: one card per goal from /profiles/options, pick one or more. */
export function GoalCards({
  goals,
  value,
  onChange,
}: {
  goals: RelationshipGoal[];
  value: RelationshipGoal[];
  onChange: (goals: RelationshipGoal[]) => void;
}) {
  return (
    <View style={styles.list} accessibilityLabel="What are you looking for? Pick one or more.">
      {goals.map((goal) => {
        const selected = value.includes(goal);
        return (
          <ChoiceCard
            key={goal}
            icon={GOAL_ICONS[goal]}
            label={GOAL_LABELS[goal]}
            description={GOAL_DESCRIPTIONS[goal]}
            selected={selected}
            onPress={() => onChange(selected ? value.filter((g) => g !== goal) : [...value, goal])}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
});
