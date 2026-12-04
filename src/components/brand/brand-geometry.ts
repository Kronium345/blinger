/**
 * Single source of truth for Blinger's brand artwork. Read by the React components
 * (BlingerLogo, BlingerWordmark) and by scripts/generate-brand-assets.mjs, which
 * renders the SVG masters and every icon/splash PNG. Plain data only: no imports.
 * Colours come from `palette` in src/theme/colors.ts (sand, copperLight, cream, ink).
 *
 * Logo: a rounded, symmetrical heart (connection), golden-sand left half and terracotta
 * right half, with a small warm-cream four-point sparkle (chemistry) off the upper-right
 * lobe. The halves are a visual rhythm only and never stand for any group of people.
 * The sparkle sits clear of the heart so it survives as a separate shape in one-colour
 * (monochrome) icons and at favicon sizes.
 */

export const LOGO_VIEWBOX = { x: 0, y: 0, width: 100, height: 100 } as const;

/** Whole heart, symmetrical about x = 50. Drawn first in the left-half colour. */
export const HEART_PATH =
  'M50 86 C22 68 10 52 10 36 C10 24 19 15 31 15 C40 15 46 20 50 27 C54 20 60 15 69 15 C81 15 90 24 90 36 C90 52 78 68 50 86 Z';

/** Right half of the heart, drawn over the whole heart, so no hairline seam shows between halves. */
export const HEART_RIGHT_PATH = 'M50 27 C54 20 60 15 69 15 C81 15 90 24 90 36 C90 52 78 68 50 86 Z';

/** Four-point sparkle with concave sides, centred at (88, 11). */
export const SPARKLE_PATH = 'M88 2 Q89.6 9.4 97 11 Q89.6 12.6 88 20 Q86.4 12.6 79 11 Q86.4 9.4 88 2 Z';

/**
 * Wordmark: original geometric lowercase "blinger", drawn as round-capped strokes on a
 * 50-unit x-height (baseline y = 100). Stroke paths render identically on every
 * platform, unlike text set in a system font.
 */
export const WORDMARK_VIEWBOX = { x: 0, y: 8, width: 392, height: 120 } as const;
export const WORDMARK_STROKE = 13;

/** Stroked segments (fill none, round caps and joins). */
export const WORDMARK_STROKES = [
  // b: ascender stem + round bowl
  'M10 20 V100',
  'M10 75 A25 25 0 1 0 60 75 A25 25 0 1 0 10 75',
  // l
  'M84 20 V100',
  // i (stem; dot below)
  'M108 52 V100',
  // n
  'M132 52 V100',
  'M132 100 V76 A25 25 0 0 1 182 76 V100',
  // g: bowl + descender hook
  'M206 75 A25 25 0 1 0 256 75 A25 25 0 1 0 206 75',
  'M256 52 V104 A24 20 0 0 1 212 116',
  // e: bar, then the bowl opening at lower right
  'M282 75 H332',
  'M332 75 A25 25 0 1 0 327.5 89.3',
  // r
  'M356 52 V100',
  'M356 80 A28 28 0 0 1 384 52',
] as const;

/** Filled dots (the i's tittle). */
export const WORDMARK_DOTS = [{ cx: 108, cy: 28, r: 8 }] as const;
