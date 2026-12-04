/**
 * Renders every Blinger app icon and splash PNG from the original brand mark below
 * (a heart with a four-point spark; no flame, no third-party artwork).
 *
 *   assets/brand/blinger-mark.svg               source mark (ink), for design tools
 *   assets/images/icon.png                      1024² cream mark on copper (iOS + default icon)
 *   assets/images/android-icon-foreground.png   1024² mark inside the adaptive-icon safe zone
 *   assets/images/android-icon-monochrome.png   1024² white mark for Android themed icons
 *   assets/images/splash-icon.png               1200² copper mark sized for Android 12+'s splash circle
 *   assets/images/favicon.png                   48² web favicon
 *
 * Colours are the theme tokens in src/theme/colors.ts; keep them in step.
 * Approach adapted from havenly/scripts/generate-app-icon.mjs and generate-splash.mjs.
 *
 * Run: npm run generate:icons
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = (file) => join(root, file);

const INK = '#291A23';
const COPPER = '#A44825';
const COPPER_LIGHT = '#C66C3B';
const CREAM = '#FFF2DD';
const SAND = '#F3D0A6';
const WHITE = '#FFFFFF';

// Same geometry as src/components/brand/brand-mark.tsx.
const HEART =
  'M44 88 C18 70 8 54 8 40 C8 28 17 20 28 20 C35 20 40.5 23.5 44 29.5 C47.5 23.5 53 20 60 20 C71 20 80 28 80 40 C80 54 70 70 44 88 Z';
const SPARK = 'M82 4 Q84.2 13.8 94 16 Q84.2 18.2 82 28 Q79.8 18.2 70 16 Q79.8 13.8 82 4 Z';

const markSvg = (heart, spark) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="${HEART}" fill="${heart}"/><path d="${SPARK}" fill="${spark}"/></svg>`;

const render = (svg, size) => sharp(Buffer.from(svg), { density: 1200 }).resize(size, size).png().toBuffer();

/** Places a mark of `markSize` px in the middle of a `canvas` px square. */
async function compose(svg, canvas, markSize, background) {
  const mark = await render(svg, markSize);
  const offset = Math.round((canvas - markSize) / 2);
  let image = sharp({
    create: { width: canvas, height: canvas, channels: 4, background: background ?? { r: 0, g: 0, b: 0, alpha: 0 } },
  }).composite([{ input: mark, left: offset, top: offset }]);
  // iOS rejects icons with transparency.
  if (background) image = image.flatten({ background }).removeAlpha();
  return image.png({ compressionLevel: 9 }).toBuffer();
}

writeFileSync(out('assets/brand/blinger-mark.svg'), markSvg(INK, COPPER_LIGHT) + '\n');

const icon = await compose(markSvg(CREAM, SAND), 1024, 640, COPPER);
await sharp(icon).toFile(out('assets/images/icon.png'));
await sharp(icon).resize(48, 48).toFile(out('assets/images/favicon.png'));

// Android masks the adaptive foreground to the inner 66%; keep the mark well inside it.
await sharp(await compose(markSvg(CREAM, SAND), 1024, 520)).toFile(out('assets/images/android-icon-foreground.png'));
await sharp(await compose(markSvg(WHITE, WHITE), 1024, 520)).toFile(out('assets/images/android-icon-monochrome.png'));

// Android 12+ shows only a 96 dp circle of the 200 dp `imageWidth` box (app.json), so the
// mark's corners must sit inside that circle with a margin. Keep IMAGE_WIDTH in step.
const IMAGE_WIDTH = 200;
const SPLASH = 1200;
const circleRadius = (96 / IMAGE_WIDTH) * SPLASH * 0.92;
const splashMark = Math.round(circleRadius * Math.SQRT2);
await sharp(await compose(markSvg(COPPER, COPPER_LIGHT), SPLASH, splashMark)).toFile(out('assets/images/splash-icon.png'));

console.log('Wrote brand mark, app icon, Android adaptive icons, splash and favicon.');
