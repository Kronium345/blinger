import { colors, palette } from '../colors';

// WCAG 2.x relative luminance and contrast ratio.
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const AA_NORMAL = 4.5;
const AA_LARGE = 3;

// Every text-on-fill pairing the components use. Add a row when you add a pairing.
const normalTextPairs: [string, string, string][] = [
  ['text on background', colors.text, colors.background],
  ['text on surface', colors.text, colors.surface],
  ['text on surfaceMuted', colors.text, colors.surfaceMuted],
  ['textMuted on background', colors.textMuted, colors.background],
  ['textMuted on surface', colors.textMuted, colors.surface],
  ['textMuted on surfaceMuted (DOB note, selected area row)', colors.textMuted, colors.surfaceMuted],
  ['textInverse on surfaceInverse', colors.textInverse, colors.surfaceInverse],
  ['onPrimary on primary', colors.onPrimary, colors.primary],
  ['onSecondary on secondary', colors.onSecondary, colors.secondary],
  ['onLike on like', colors.onLike, colors.like],
  ['onDanger on danger', colors.onDanger, colors.danger],
  ['danger on background', colors.danger, colors.background],
  ['like on surface', colors.like, colors.surface],
  ['primary on surface', colors.primary, colors.surface],
  ['danger on surface', colors.danger, colors.surface],
];

// Non-text UI that carries meaning: selected-plan border, radio, input borders, focus ring, meters.
const nonTextPairs: [string, string, string][] = [
  ['primary (selected plan, radio, meter) on surface', colors.primary, colors.surface],
  ['primary (meter fill) on surfaceMuted track', colors.primary, colors.surfaceMuted],
  ['borderStrong (input, radio) on surface', colors.borderStrong, colors.surface],
  ['borderStrong (toggle chip, checkbox outline) on background', colors.borderStrong, colors.background],
  ['primary (selected chip, checked box) on background', colors.primary, colors.background],
  ['focus ring on surface', colors.focus, colors.surface],
  ['focus (selected photo outline) on background', colors.focus, colors.background],
  ['danger (invalid input) on surface', colors.danger, colors.surface],
  ['primary (choice card icon) on surfaceMuted bubble', colors.primary, colors.surfaceMuted],
  ['onPrimary (selected choice card icon) on accent bubble', colors.onPrimary, colors.accent],
];

describe('Copper & Cream contrast (WCAG AA)', () => {
  it.each(normalTextPairs)('%s ≥ 4.5:1', (_name, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(AA_NORMAL);
  });

  it.each(nonTextPairs)('%s ≥ 3:1', (_name, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(AA_LARGE);
  });

  it('copperLight is decorative only: it fails AA for small text on cream', () => {
    // Guards the AGENTS.md rule; if this starts passing the rule can be relaxed.
    expect(contrast(palette.copperLight, palette.cream)).toBeLessThan(AA_NORMAL);
  });

  it('non-text UI (borders of the Pass button) meets 3:1', () => {
    expect(contrast(colors.pass, colors.surface)).toBeGreaterThanOrEqual(AA_LARGE);
  });
});
