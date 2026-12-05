import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/text';
import { colors, iconSize, radius, spacing } from '@/theme';

export type Point = { icon: LucideIcon; title: string; body: string };

/**
 * A short heading with an espresso icon tile, then one card per point (icon, bold title, one sentence).
 * Used for the community guidelines and the self-identification explanation.
 */
export function PointCards({
  icon: HeaderIcon,
  title,
  subtitle,
  points,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  points: Point[];
}) {
  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={styles.headerTile}>
          <HeaderIcon size={iconSize.md} color={colors.textInverse} />
        </View>
        <View style={styles.flex}>
          <AppText variant="heading" accessibilityRole="header">
            {title}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {subtitle}
          </AppText>
        </View>
      </View>
      <View style={styles.list} accessibilityRole="list">
        {points.map(({ icon: Icon, title: pointTitle, body }) => (
          <View key={pointTitle} style={styles.card} accessible accessibilityLabel={`${pointTitle}. ${body}`}>
            <View style={styles.icon}>
              <Icon size={iconSize.md} color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{pointTitle}</AppText>
              <AppText variant="caption" color="textMuted">
                {body}
              </AppText>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerTile: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceInverse,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { gap: spacing.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
