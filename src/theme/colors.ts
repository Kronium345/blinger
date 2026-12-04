/**
 * Blinger "Copper & Cream" palette (AGENTS.md › Visual system).
 *
 * `palette` holds the raw brand values; screens use the semantic `colors` roles below,
 * never raw hex. Colours describe UI roles only and are never used to classify people.
 * Contrast pairs are checked against WCAG AA in src/theme/__tests__/contrast.test.ts.
 */
export const palette = {
  ink: '#291A23',
  copper: '#A44825',
  copperLight: '#C66C3B',
  cream: '#FFF2DD',
  sand: '#F3D0A6',
  plum: '#69445D',
  sage: '#28634E',
  error: '#A52F40',
  white: '#FFFFFF',
} as const;

export const colors = {
  /** Main app background. */
  background: palette.cream,
  /** Cards and raised sheets. */
  surface: palette.white,
  /** Secondary surfaces: chips, input fills, quiet panels. */
  surfaceMuted: palette.sand,
  /** Dark brand surface (welcome hero, banners). */
  surfaceInverse: palette.ink,

  text: palette.ink,
  /** Secondary text on cream or white. */
  textMuted: palette.plum,
  /** Text on ink, copper, plum, sage or error fills. */
  textInverse: palette.cream,

  /** Primary actions: filled copper with `onPrimary` text. */
  primary: palette.copper,
  onPrimary: palette.cream,
  /** Decorative only: never small text on cream (fails AA). */
  accent: palette.copperLight,
  /** Secondary actions. */
  secondary: palette.plum,
  onSecondary: palette.cream,

  /** Like / success. Always paired with an icon or label, never colour alone. */
  like: palette.sage,
  onLike: palette.white,
  /** Pass is neutral, not "bad": ink outline on white. */
  pass: palette.ink,

  danger: palette.error,
  onDanger: palette.white,

  border: palette.sand,
  borderStrong: palette.plum,
  focus: palette.copper,

  /** Scrims and shadows are ink at low opacity. */
  scrim: 'rgba(41, 26, 35, 0.55)',
  shadow: palette.ink,
} as const;

export type ColorToken = keyof typeof colors;
