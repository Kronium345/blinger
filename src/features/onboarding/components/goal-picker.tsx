import { StyleSheet, View } from 'react-native';

import { GOAL_LABELS, type RelationshipGoal } from '@/api';
import { ToggleChip } from '@/components/ui/toggle-chip';
import { spacing } from '@/theme';

type GoalPickerProps = {
  goals: RelationshipGoal[];
  value: RelationshipGoal[];
  onChange: (goals: RelationshipGoal[]) => void;
};

export function GoalPicker({ goals, value, onChange }: GoalPickerProps) {
  return (
    <View style={styles.wrap} accessibilityLabel="What are you looking for?">
      {goals.map((goal) => {
        const selected = value.includes(goal);
        return (
          <ToggleChip
            key={goal}
            label={GOAL_LABELS[goal]}
            selected={selected}
            onToggle={() => onChange(selected ? value.filter((g) => g !== goal) : [...value, goal])}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
