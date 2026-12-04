import { colors, palette } from "@/theme";

// Blinger tokens instead of the upstream hex values (no raw hex in src/ outside src/theme).
const PALETTE = {
  island: palette.ink,
  card: colors.surfaceInverse,
  accent: colors.onPrimary,
  message: colors.textInverse,
  avatar: colors.primary,
  shadow: colors.shadow,
} as const;

export { PALETTE };
