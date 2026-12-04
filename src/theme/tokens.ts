import { palette } from './colors';
import { Platform, type TextStyle } from 'react-native';

/** 4pt spacing scale. Screens use `screen` for horizontal page padding. */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
  screen: 20,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

/**
 * Minimum touch targets (AGENTS.md): 44pt on iOS, 48dp on Android.
 * Visual elements smaller than this get `hitSlop` instead of growing.
 */
export const touchTarget = Platform.select({ ios: 44, default: 48 });

export const iconSize = {
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
} as const;

/**
 * System fonts (AGENTS.md: prefer system font or licensed Manrope / DM Sans).
 * Dynamic type stays on: never set `allowFontScaling={false}`; cap with `maxFontSizeMultiplier` only where layout would break.
 */
const family = Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' });
const familyDisplay = Platform.select({ ios: 'ui-rounded', android: 'sans-serif-medium', default: 'System' });

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const satisfies Record<string, TextStyle['fontWeight']>;

export const typography = {
  display: { fontFamily: familyDisplay, fontSize: 40, lineHeight: 46, fontWeight: fontWeight.bold, letterSpacing: -0.5 },
  title: { fontFamily: familyDisplay, fontSize: 28, lineHeight: 34, fontWeight: fontWeight.bold, letterSpacing: -0.3 },
  heading: { fontFamily: family, fontSize: 20, lineHeight: 26, fontWeight: fontWeight.semibold },
  body: { fontFamily: family, fontSize: 16, lineHeight: 24, fontWeight: fontWeight.regular },
  bodyStrong: { fontFamily: family, fontSize: 16, lineHeight: 24, fontWeight: fontWeight.semibold },
  label: { fontFamily: family, fontSize: 15, lineHeight: 20, fontWeight: fontWeight.semibold },
  caption: { fontFamily: family, fontSize: 13, lineHeight: 18, fontWeight: fontWeight.regular },
  overline: { fontFamily: family, fontSize: 12, lineHeight: 16, fontWeight: fontWeight.bold, letterSpacing: 1 },
} as const satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;

/** Motion tokens (expo-animation skill tables). Springs for anything a finger touched. */
export const motion = {
  press: { scale: 0.97, durationMs: 120 },
  springSettle: { duration: 400, dampingRatio: 1 },
  springSnapBack: { duration: 400, dampingRatio: 0.8 },
  /** Ease-out for UI entering/leaving. */
  easeOut: [0.23, 1, 0.32, 1] as const,
  /** Card fly-off after a committed swipe. */
  swipeOutMs: 220,
} as const;

export const elevation = {
  card: {
    shadowColor: palette.ink,
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  raised: {
    shadowColor: palette.ink,
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
} as const;
