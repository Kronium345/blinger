import { Square, SquareCheckBig } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, iconSize, radius, spacing, touchTarget } from '@/theme';

import { AppText } from './text';

type CheckboxRowProps = {
  label: string;
  description?: string;
  checked: boolean;
  onToggle: () => void;
};

/** A full-width checkbox with a visible box and tick (not colour alone) and a large touch target. */
export function CheckboxRow({ label, description, checked, onToggle }: CheckboxRowProps) {
  const Icon = checked ? SquareCheckBig : Square;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityHint={description}
      accessibilityState={{ checked }}
      onPress={onToggle}
      style={({ pressed }) => [styles.row, checked && styles.checked, pressed && styles.pressed]}
    >
      <Icon size={iconSize.lg} color={checked ? colors.primary : colors.text} strokeWidth={2.25} />
      <View style={styles.text}>
        <AppText variant="label">{label}</AppText>
        {description ? (
          <AppText variant="caption" color="textMuted">
            {description}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touchTarget + spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  checked: { borderColor: colors.primary, borderWidth: 2 },
  pressed: { opacity: 0.85 },
  text: { flex: 1, gap: 2 },
});
