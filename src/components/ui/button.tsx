import type { LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';

import { colors, iconSize, motion, radius, spacing, touchTarget, type ColorToken } from '@/theme';

import { AppText } from './text';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'inverse' | 'danger';
type Size = 'md' | 'lg';

const VARIANTS: Record<Variant, { bg: ColorToken | null; fg: ColorToken; border: ColorToken | null }> = {
  primary: { bg: 'primary', fg: 'onPrimary', border: null },
  secondary: { bg: 'secondary', fg: 'onSecondary', border: null },
  outline: { bg: 'surface', fg: 'text', border: 'text' },
  ghost: { bg: null, fg: 'text', border: null },
  inverse: { bg: 'background', fg: 'text', border: null },
  // Destructive and irreversible actions only (e.g. deleting an account).
  danger: { bg: 'danger', fg: 'onDanger', border: null },
};

export type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  /** A custom leading element (e.g. a brand logo); wins over `icon`. */
  leading?: ReactNode;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Full-width action button. Press feedback is a 0.97 scale CSS transition (UI thread, no shared value). */
export function Button({ label, variant = 'primary', size = 'lg', icon: Icon, leading, loading, disabled, style, ...rest }: ButtonProps) {
  const [pressed, setPressed] = useState(false);
  const v = VARIANTS[variant];
  const fg = colors[v.fg];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      pressRetentionOffset={16}
      style={style}
      {...rest}
    >
      <Animated.View
        style={[
          styles.base,
          pressTransition,
          size === 'lg' ? styles.lg : styles.md,
          v.bg && { backgroundColor: colors[v.bg] },
          v.border && { borderWidth: 1.5, borderColor: colors[v.border] },
          pressed && styles.pressed,
          isDisabled && styles.disabled,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={fg} />
        ) : (
          <View style={styles.content}>
            {leading ?? (Icon ? <Icon size={iconSize.md} color={fg} strokeWidth={2.25} /> : null)}
            <AppText variant="label" color={v.fg} numberOfLines={1}>
              {label}
            </AppText>
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

// Reanimated CSS transition, kept out of StyleSheet.create (whose types only allow string easings).
// Native Reanimated accepts only named easings as strings, so the curve must come from cubicBezier().
const pressTransition = {
  transitionProperty: 'transform',
  transitionDuration: `${motion.press.durationMs}ms`,
  transitionTimingFunction: cubicBezier(...motion.easeOut),
} as const;

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    transform: [{ scale: 1 }],
  },
  md: { minHeight: touchTarget },
  lg: { minHeight: Math.max(touchTarget, 54) },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pressed: { transform: [{ scale: motion.press.scale }] },
  disabled: { opacity: 0.55 },
});
