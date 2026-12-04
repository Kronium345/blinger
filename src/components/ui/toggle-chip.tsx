import { Check, Plus } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';

import { colors, fontWeight, iconSize, radius, spacing, touchTarget } from '@/theme';

import { AppText } from './text';

type ToggleChipProps = {
  label: string;
  selected: boolean;
  onToggle: () => void;
  /** Radio behaviour (one of a set) instead of checkbox behaviour. */
  single?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
};

/**
 * A pressable choice. Selected state is a filled copper chip with a check icon, so it never relies on
 * colour alone; screen readers hear "selected" / "checked".
 */
export function ToggleChip({ label, selected, onToggle, single, disabled, accessibilityHint }: ToggleChipProps) {
  const Icon = selected ? Check : Plus;
  return (
    <Pressable
      accessibilityRole={single ? 'radio' : 'checkbox'}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={single ? { selected, disabled } : { checked: selected, disabled }}
      onPress={onToggle}
      disabled={disabled}
      hitSlop={4}
      style={({ pressed }) => [styles.chip, selected ? styles.on : styles.off, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Icon size={iconSize.sm} color={selected ? colors.onPrimary : colors.text} strokeWidth={2.5} />
      <AppText variant="caption" color={selected ? 'onPrimary' : 'text'} style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1.5,
  },
  off: { backgroundColor: colors.surface, borderColor: colors.borderStrong },
  on: { backgroundColor: colors.primary, borderColor: colors.primary },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.55 },
  label: { fontWeight: fontWeight.semibold },
});
