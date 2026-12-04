import { StyleSheet, View } from 'react-native';

import type { ProfileOptions } from '@/api';
import { AppText } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ToggleChip } from '@/components/ui/toggle-chip';
import { spacing } from '@/theme';

import { freeTextError } from '../rules/profile-text';

type Prompt = { questionId: string; answer: string } | null;
type PromptPickerProps = {
  options: ProfileOptions;
  value: Prompt;
  onChange: (prompt: Prompt) => void;
};

/** One optional prompt from the server's list, with a short answer. */
export function PromptPicker({ options, value, onChange }: PromptPickerProps) {
  const question = options.promptQuestions.find((q) => q.id === value?.questionId);
  return (
    <View style={styles.root}>
      <View accessibilityRole="radiogroup" style={styles.wrap}>
        {options.promptQuestions.map((q) => {
          const selected = q.id === value?.questionId;
          return (
            <ToggleChip
              key={q.id}
              single
              label={q.question}
              selected={selected}
              onToggle={() => onChange(selected ? null : { questionId: q.id, answer: value?.answer ?? '' })}
            />
          );
        })}
      </View>
      {question && value ? (
        <TextField
          label={question.question}
          value={value.answer}
          onChangeText={(answer) => onChange({ ...value, answer })}
          multiline
          maxLength={options.limits.promptAnswer.max}
          error={freeTextError(value.answer, options.limits.promptAnswer.max)}
        />
      ) : (
        <AppText variant="caption" color="textMuted">
          Pick a prompt to answer, or leave it for now.
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
