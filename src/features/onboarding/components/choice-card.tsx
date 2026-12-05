import { Check, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/text';
import { colors, iconSize, radius, spacing, touchTarget } from '@/theme';

type ChoiceCardProps = {
  icon: LucideIcon;
  label: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
  /** Radio behaviour (one of a set) instead of checkbox behaviour. */
  single?: boolean;
};

/**
 * A large choice with an icon. Selected = copper fill plus a check mark, so it never relies on colour
 * alone; screen readers hear "selected" (radio) or "checked" (checkbox).
 */
export function ChoiceCard({ icon: Icon, label, description, selected, onPress, single }: ChoiceCardProps) {
  const fg = selected ? colors.onPrimary : colors.text;
  return (
    <Pressable
      accessibilityRole={single ? 'radio' : 'checkbox'}
      accessibilityLabel={description ? `${label}. ${description}` : label}
      accessibilityState={single ? { selected } : { checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.card, selected ? styles.on : styles.off, pressed && styles.pressed]}
    >
      <View style={[styles.icon, selected ? styles.iconOn : styles.iconOff]}>
        <Icon size={iconSize.lg} color={selected ? colors.onPrimary : colors.primary} strokeWidth={2.25} />
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong" color={selected ? 'onPrimary' : 'text'}>
          {label}
        </AppText>
        {description ? (
          <AppText variant="caption" color={selected ? 'onPrimary' : 'textMuted'}>
            {description}
          </AppText>
        ) : null}
      </View>
      {selected ? <Check size={iconSize.md} color={fg} strokeWidth={2.5} /> : <View style={styles.checkSpace} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touchTarget + spacing.lg,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1.5,
  },
  off: { backgroundColor: colors.surface, borderColor: colors.borderStrong },
  on: { backgroundColor: colors.primary, borderColor: colors.primary },
  pressed: { opacity: 0.85 },
  icon: { width: touchTarget, height: touchTarget, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  iconOff: { backgroundColor: colors.surfaceMuted },
  iconOn: { backgroundColor: colors.accent },
  text: { flex: 1, gap: spacing.xxs },
  checkSpace: { width: iconSize.md },
});
