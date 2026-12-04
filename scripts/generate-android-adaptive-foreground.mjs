/**
 * Scales the Blinger mark down on a 1024×1024 canvas for Android adaptive icons.
 * Copied from havenly/scripts/generate-android-adaptive-foreground.mjs, which followed
 * oq-agile-athletes; here it writes both the full-colour foreground and the monochrome
 * (themed icon) layer.
 *
 * Android masks foreground art outside the 66 dp safe circle of the 108 dp canvas
 * (a radius of 30.6% of the canvas). The logo's farthest points are the sparkle's tips,
 * 61.3% of the mark's size from its centre, so the mark must be at most 0.306 / 0.613 ≈ 50%
 * of the canvas. 48% keeps the sparkle inside a circular mask with a small margin while the
 * heart still fills the launcher shape. (havenly uses 72% for its squarer house mark,
 * oq-agile-athletes 96% for a round logo.)
 *
 * Sources come from scripts/generate-brand-assets.mjs. Run: npm run generate:android-icon
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

const CANVAS = 1024;
const LOGO_SCALE = 0.48;

const layers = [
  { source: 'assets/branding/blinger-logo-mark.png', output: 'assets/images/android-icon-foreground.png' },
  { source: 'assets/branding/blinger-logo-mono.png', output: 'assets/images/android-icon-monochrome.png' },
];

const logoSize = Math.round(CANVAS * LOGO_SCALE);
const inset = Math.round((CANVAS - logoSize) / 2);

for (const { source, output } of layers) {
  const resized = await sharp(join(root, source))
    .resize(logoSize, logoSize, {
      fit: 'inside',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();

  const meta = await sharp(resized).metadata();
  const padTop = inset + Math.round((logoSize - (meta.height ?? logoSize)) / 2);
  const padLeft = inset + Math.round((logoSize - (meta.width ?? logoSize)) / 2);
  const padBottom = CANVAS - (meta.height ?? logoSize) - padTop;
  const padRight = CANVAS - (meta.width ?? logoSize) - padLeft;

  await sharp(resized)
    .extend({
      top: padTop,
      bottom: padBottom,
      left: padLeft,
      right: padRight,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toFile(join(root, output));

  console.log(`Wrote ${output} (logo at ${LOGO_SCALE * 100}% scale)`);
}
