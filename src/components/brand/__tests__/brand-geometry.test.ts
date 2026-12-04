import { HEART_PATH, HEART_RIGHT_PATH, LOGO_VIEWBOX, SPARKLE_PATH } from '../brand-geometry';

// scripts/generate-brand-assets.mjs and generate-android-adaptive-foreground.mjs size the
// splash and Android icons assuming no point of the logo is farther than 61.2% of the
// viewBox from its centre. If the artwork grows past that, those scales must change too.
const REACH = 0.613;

function points(path: string) {
  const numbers = path.match(/-?\d+(\.\d+)?/g)!.map(Number);
  const pairs: [number, number][] = [];
  for (let i = 0; i < numbers.length; i += 2) pairs.push([numbers[i], numbers[i + 1]]);
  return pairs;
}

describe('brand geometry', () => {
  const cx = LOGO_VIEWBOX.width / 2;
  const cy = LOGO_VIEWBOX.height / 2;

  it('keeps every logo point inside the reach the icon scripts assume', () => {
    const all = [HEART_PATH, HEART_RIGHT_PATH, SPARKLE_PATH].flatMap(points);
    const farthest = Math.max(...all.map(([x, y]) => Math.hypot(x - cx, y - cy)));
    expect(farthest / LOGO_VIEWBOX.width).toBeLessThanOrEqual(REACH);
  });

  it('keeps the heart symmetrical about the centre line', () => {
    const xs = points(HEART_PATH).map(([x]) => x);
    expect(Math.min(...xs) + Math.max(...xs)).toBe(LOGO_VIEWBOX.width);
  });

  it('keeps the sparkle clear of the heart so it survives in one-colour icons', () => {
    const heartTop = Math.min(...points(HEART_PATH).map(([, y]) => y));
    const sparkleBottom = Math.max(...points(SPARKLE_PATH).map(([, y]) => y));
    const heartRight = Math.max(...points(HEART_PATH).map(([x]) => x));
    const sparkleLeft = Math.min(...points(SPARKLE_PATH).map(([x]) => x));
    // Disjoint unless the sparkle overlaps both the heart's top band and its right edge.
    expect(sparkleBottom > heartTop && sparkleLeft < heartRight - 15).toBe(false);
  });
});
