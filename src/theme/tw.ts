import { create } from 'twrnc';

import { colors, palette } from './colors';
import { radius, spacing, typography } from './tokens';

/**
 * twrnc bound to the same tokens as `colors` / `spacing` / `radius`, so utility classes and
 * StyleSheet styles can't drift apart. Use semantic names: `bg-background`, `text-text-muted`,
 * `bg-primary`, `p-screen`, `rounded-xl`, `text-body`. Raw brand names (`bg-copper`) exist
 * for illustrations only. Twrnc reads tokens here, not from a tailwind.config.js.
 */
const kebab = (key: string) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const toKebab = (obj: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(obj).map(([k, v]) => [kebab(k), v]));

const px = (obj: Record<string, number>) =>
  Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, `${v}px`]));

export const tw = create({
  theme: {
    extend: {
      colors: { ...toKebab(palette), ...toKebab(colors) },
      spacing: px(spacing),
      borderRadius: px(radius),
      fontSize: Object.fromEntries(
        Object.entries(typography).map(([name, t]) => [kebab(name), [`${t.fontSize}px`, { lineHeight: `${t.lineHeight}px` }]]),
      ),
    },
  },
});
