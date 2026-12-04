import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { colors, fontWeight, iconSize, radius, spacing } from '@/theme';

import { AppText } from './text';

type ChipProps = {
  label: string;
  /** `shared` marks something both people have in common: icon + fill, never colour alone. */
  tone?: 'default' | 'shared';
  icon?: LucideIcon;
};

export function Chip({ label, tone = 'default', icon: Icon }: ChipProps) {
  const shared = tone === 'shared';
  return (
    <View style={[styles.chip, shared ? styles.shared : styles.default]}>
      {Icon ? <Icon size={iconSize.sm} color={shared ? colors.onLike : colors.text} strokeWidth={2.25} /> : null}
      <AppText variant="caption" color={shared ? 'onLike' : 'text'} style={styles.label}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
  },
  default: { backgroundColor: colors.surfaceMuted },
  shared: { backgroundColor: colors.like },
  label: { fontWeight: fontWeight.semibold },
});
