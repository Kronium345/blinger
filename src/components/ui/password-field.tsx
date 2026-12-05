import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { colors, iconSize, radius, spacing, touchTarget, typography } from '@/theme';

import { AppText } from './text';

type PasswordFieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  /** `new` for sign-up and reset (password managers offer to save), `current` for sign-in. */
  purpose: 'new' | 'current';
  hint?: string;
  error?: string | null;
  onSubmitEditing?: () => void;
  autoFocus?: boolean;
};

/** A labelled password input with a show/hide button. Passwords are never trimmed. */
export function PasswordField({ label, value, onChangeText, purpose, hint, error, onSubmitEditing, autoFocus }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <View style={styles.root}>
      <AppText variant="label">{label}</AppText>
      {hint ? (
        <AppText variant="caption" color="textMuted">
          {hint}
        </AppText>
      ) : null}
      <View style={[styles.box, focused && styles.focused, !!error && styles.invalid]}>
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={hint}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!visible}
          textContentType={purpose === 'new' ? 'newPassword' : 'password'}
          autoComplete={purpose === 'new' ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          maxLength={128}
          returnKeyType="done"
          onSubmitEditing={onSubmitEditing}
          autoFocus={autoFocus}
          placeholderTextColor={colors.textMuted}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
          onPress={() => setVisible((v) => !v)}
          hitSlop={4}
          style={styles.toggle}
        >
          <Icon size={iconSize.md} color={colors.textMuted} />
        </Pressable>
      </View>
      {error ? (
        <AppText variant="caption" color="danger" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touchTarget,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    paddingLeft: spacing.md,
  },
  input: { ...typography.body, flex: 1, color: colors.text, paddingVertical: spacing.sm },
  toggle: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  focused: { borderColor: colors.focus, borderWidth: 2 },
  invalid: { borderColor: colors.danger },
});
