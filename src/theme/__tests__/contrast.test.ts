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
  ['textInverse on surfaceInverse', colors.textInverse, colors.surfaceInverse],
  ['onPrimary on primary', colors.onPrimary, colors.primary],
  ['onSecondary on secondary', colors.onSecondary, colors.secondary],
  ['onLike on like', colors.onLike, colors.like],
  ['onDanger on danger', colors.onDanger, colors.danger],
  ['danger on background', colors.danger, colors.background],
  ['like on surface', colors.like, colors.surface],
  ['primary on surface', colors.primary, colors.surface],
];

describe('Copper & Cream contrast (WCAG AA)', () => {
  it.each(normalTextPairs)('%s ≥ 4.5:1', (_name, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(AA_NORMAL);
  });

  it('copperLight is decorative only: it fails AA for small text on cream', () => {
    // Guards the AGENTS.md rule; if this starts passing the rule can be relaxed.
    expect(contrast(palette.copperLight, palette.cream)).toBeLessThan(AA_NORMAL);
  });

  it('non-text UI (borders of the Pass button) meets 3:1', () => {
    expect(contrast(colors.pass, colors.surface)).toBeGreaterThanOrEqual(AA_LARGE);
  });
});
