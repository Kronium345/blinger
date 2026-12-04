# 02 · App icon, splash screen and brand components

Status: done

## Goal
Blinger's launcher icon, native splash, favicon and in-app headers all show one original heart-and-sparkle logo on espresso, generated from a single geometry file, with a splash that never hangs or flashes white.

## Decisions
- Logo: symmetrical heart, golden-sand left half, terracotta right half, small warm-cream four-point sparkle off the upper-right lobe (clear of the heart so it survives in one-colour icons). Colours are a visual rhythm only, never tied to any group.
- Geometry in `src/components/brand/brand-geometry.ts` (no hex there); colours from `palette` in `src/theme/colors.ts`. The scripts import both directly (Node type stripping).
- Original stroke-drawn wordmark instead of system-font text, so it looks identical on every platform.
- Android adaptive scale copied from havenly's `generate-android-adaptive-foreground.mjs`: 48% (sparkle tips reach 61.3% of the mark from centre; safe circle radius is 30.6% of the canvas).
- Splash: `imageWidth` 200 dp, `contain`, espresso; mark sized inside Android 12+'s 192 dp visible circle.
- On light surfaces the logo sits in an espresso tile (like the app icon), so the sand half keeps contrast.
- Session restore limited to 4 s; 8 s failsafe hide; native splash hides on the first real screen's layout; `BrandedLoadingScreen` mirrors the splash in the meantime. No fonts to load (system fonts).
- Licence files removed at the owner's request (LICENSE, THIRD_PARTY_NOTICES.md).

## Out of scope
AGENTS.md edits (the brief forbids them), animated intro, onboarding/match screens (not built yet), dark mode.

## Verification
`npm run generate:icons`; PNG size/alpha check; contact sheet of icon, splash, adaptive masks, monochrome, favicon; `npx expo config --type public`; typecheck, lint, tests, doctor; Android and web exports; web preview of welcome and discover headers and the favicon.

## Result
- Icon 1024² opaque RGB; splash, foreground, monochrome 1024² with alpha; favicon 64² (export emits a 48² `.ico`). All marks inside safe zones on circle and squircle masks.
- Typecheck ✅, lint ✅, 46 tests ✅ (new: brand geometry reach/symmetry, session restore timeout), expo-doctor 20/20 ✅, `expo config` ✅, web + Android exports ✅, web preview ✅.
- Not checked: native splash and launcher icon on a device (need a new native build; Expo Go shows its own).
- AGENTS.md still names `brand-mark.tsx`, `assets/brand/google-g.svg` and `THIRD_PARTY_NOTICES.md`; update when the owner allows.
