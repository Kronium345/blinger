import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { colors, radius, spacing, touchTarget, typography } from '@/theme';

import { AppText } from './text';

type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  hint?: string;
  error?: string | null;
};

/** Labelled text input. The label is visible (not a placeholder) and read with the field. */
export function TextField({ label, hint, error, multiline, maxLength, value, ...rest }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.root}>
      <AppText variant="label">{label}</AppText>
      {hint ? (
        <AppText variant="caption" color="textMuted">
          {hint}
        </AppText>
      ) : null}
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        value={value}
        maxLength={maxLength}
        multiline={multiline}
        placeholderTextColor={colors.textMuted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, multiline && styles.multiline, focused && styles.focused, !!error && styles.invalid]}
        {...rest}
      />
      <View style={styles.footer}>
        {error ? (
          <AppText variant="caption" color="danger" accessibilityRole="alert" style={styles.flex}>
            {error}
          </AppText>
        ) : (
          <View style={styles.flex} />
        )}
        {maxLength && value !== undefined ? (
          <AppText variant="caption" color="textMuted">
            {value.length}/{maxLength}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  flex: { flex: 1 },
  input: {
    ...typography.body,
    color: colors.text,
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  multiline: { minHeight: 112, textAlignVertical: 'top' },
  focused: { borderColor: colors.focus, borderWidth: 2 },
  invalid: { borderColor: colors.danger },
  footer: { flexDirection: 'row', gap: spacing.sm },
});
