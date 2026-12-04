/**
 * Renders Blinger's brand files from src/components/brand/brand-geometry.ts (the same
 * geometry the app's BlingerLogo / BlingerWordmark components draw).
 *
 *   assets/branding/blinger-logo.svg        editable vector master: heart + sparkle
 *   assets/branding/blinger-wordmark.svg    editable vector master: "blinger" wordmark
 *   assets/branding/blinger-logo-mark.png   1024² transparent full-colour mark (Android source)
 *   assets/branding/blinger-logo-mono.png   1024² transparent white silhouette (Android source)
 *   assets/images/icon.png                  1024² opaque: mark on espresso (iOS + default icon)
 *   assets/images/splash-icon.png           1024² transparent: mark sized for Android 12+'s splash circle
 *   assets/images/favicon.png               64² simplified icon for browser tabs
 *
 * Then scripts/generate-android-adaptive-foreground.mjs scales the two Android sources
 * into the adaptive-icon safe zone. `npm run generate:icons` runs both.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

import {
  HEART_PATH,
  HEART_RIGHT_PATH,
  LOGO_VIEWBOX,
  SPARKLE_PATH,
  WORDMARK_DOTS,
  WORDMARK_STROKE,
  WORDMARK_STROKES,
  WORDMARK_VIEWBOX,
} from '../src/components/brand/brand-geometry.ts';
import { palette } from '../src/theme/colors.ts';

// Brand names for the theme palette (Espresso, Golden Sand, Terracotta, Warm Cream).
const C = { espresso: palette.ink, sand: palette.sand, terracotta: palette.copperLight, cream: palette.cream, white: palette.white };

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = (file) => join(root, file);
mkdirSync(out('assets/branding'), { recursive: true });

const vb = (v) => `${v.x} ${v.y} ${v.width} ${v.height}`;

/** Logo SVG. `mono` draws every part in one colour (Android themed icon). */
function logoSvg({ left = C.sand, right = C.terracotta, sparkle = C.cream, mono } = {}) {
  const [l, r, s] = mono ? [mono, mono, mono] : [left, right, sparkle];
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb(LOGO_VIEWBOX)}" width="1024" height="1024">`,
    '  <title>Blinger</title>',
    `  <path d="${HEART_PATH}" fill="${l}"/>`,
    `  <path d="${HEART_RIGHT_PATH}" fill="${r}"/>`,
    `  <path d="${SPARKLE_PATH}" fill="${s}"/>`,
    '</svg>',
  ].join('\n');
}

function wordmarkSvg(color = C.espresso) {
  const strokes = WORDMARK_STROKES.map((d) => `    <path d="${d}"/>`).join('\n');
  const dots = WORDMARK_DOTS.map(({ cx, cy, r }) => `  <circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`).join('\n');
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb(WORDMARK_VIEWBOX)}" width="${WORDMARK_VIEWBOX.width * 2}" height="${WORDMARK_VIEWBOX.height * 2}">`,
    '  <title>Blinger</title>',
    `  <g fill="none" stroke="${color}" stroke-width="${WORDMARK_STROKE}" stroke-linecap="round" stroke-linejoin="round">`,
    strokes,
    '  </g>',
    dots,
    '</svg>',
  ].join('\n');
}

const transparent = { r: 0, g: 0, b: 0, alpha: 0 };
// The SVG declares 1024 px; render at 2× the target size (72 dpi = 1×), then downsample.
const render = (svg, size) => sharp(Buffer.from(svg), { density: Math.ceil((72 * 2 * size) / 1024) }).resize(size, size).png().toBuffer();

/** Centres a `markSize` px logo on a `canvas` px square; opaque when `background` is given. */
async function compose(svg, canvas, markSize, background) {
  const offset = Math.round((canvas - markSize) / 2);
  let image = sharp({ create: { width: canvas, height: canvas, channels: 4, background: background ?? transparent } }).composite([
    { input: await render(svg, markSize), left: offset, top: offset },
  ]);
  // iOS rejects icons with any transparency, so the icon is flattened onto espresso.
  if (background) image = image.flatten({ background }).removeAlpha();
  return image.png({ compressionLevel: 9 }).toBuffer();
}

// Vector masters.
writeFileSync(out('assets/branding/blinger-logo.svg'), logoSvg() + '\n');
writeFileSync(out('assets/branding/blinger-wordmark.svg'), wordmarkSvg() + '\n');

// Full-canvas transparent sources for the Android script.
await sharp(await render(logoSvg(), 1024)).toFile(out('assets/branding/blinger-logo-mark.png'));
await sharp(await render(logoSvg({ mono: C.white }), 1024)).toFile(out('assets/branding/blinger-logo-mono.png'));

// App icon: 62% mark on espresso, square (the OS applies its own corner mask).
await sharp(await compose(logoSvg(), 1024, 636, C.espresso)).toFile(out('assets/images/icon.png'));

// Favicon: tighter padding so the heart reads at tab size.
await sharp(await compose(logoSvg(), 512, 420, C.espresso)).resize(64, 64).toFile(out('assets/images/favicon.png'));

// Splash: app.json shows this at imageWidth 200 dp on espresso. Android 12+ shows only a
// 96 dp-radius circle of that box, so the logo's farthest point (a sparkle tip, 61% of the
// mark's size from its centre) must fall inside it with a margin. Keep IMAGE_WIDTH in step.
const IMAGE_WIDTH = 200;
const SPLASH = 1024;
const REACH = 0.613; // farthest logo point from centre, as a fraction of the mark size
const splashMark = Math.floor(((96 / IMAGE_WIDTH) * SPLASH * 0.92) / REACH);
await sharp(await compose(logoSvg(), SPLASH, splashMark)).toFile(out('assets/images/splash-icon.png'));

console.log(`Wrote SVG masters, Android sources, icon, favicon and splash (splash mark ${splashMark}px of ${SPLASH}).`);
