# Tutorial asset audit (Phase 1)

Source inspected: `Desktop/blinger/TinderAssets/` (extracted `TinderAssets.zip`) and the public repository
https://github.com/VadimNotJustDev/TinderClone. Nothing from either was copied into this project.

| Item | What it is | Decision | Replacement |
|---|---|---|---|
| `assets/data/users.js` | 5 fixtures: the tutorial author (twice) and three public figures (Elon Musk, "Zuck", Jeffrey Bezos) with remote S3 photo URLs and joke bios, one sexual | Not used: real people, no rights to likenesses, unsuitable content | `src/api/mock/fixtures.ts`: 8 invented profiles, `demo-` IDs, `isFixture: true`, visible "Fictional demo profile" badge, abstract generated art, no photos |
| `assets/images/LIKE.png`, `nope.png` | Raster "LIKE"/"NOPE" stamp images | Not used: tutorial/Tinder-style artwork | Text + icon overlays ("Like" with heart, "Pass" with cross) in `swipe-deck.tsx`, built from theme tokens |
| `icons.txt` | Icon names: Fontisto `tinder`, star-four-points, chat bubbles, user; undo, cross, star, heart, flash | Not used: includes Tinder's mark; Blinger has no super-like/boost/undo in Phase 1 | Tabs: SF Symbols / Material (`sparkles`, `heart`, `person.crop.circle`); actions: lucide `X`, `Heart`; brand: original heart + spark |
| `TinderPresentation.pdf` | Slides | Not reviewed; no rights assumed | — |
| `.DS_Store`, `__MACOSX/` | macOS metadata | Not copied; `.DS_Store` is in `.gitignore` | — |

## Outdated dependencies in the reference repository

React 17.0.1, React Native 0.64.2, react-native-gesture-handler ^1.10.3, react-native-reanimated ^2.0.0, bare RN
(no Expo), JavaScript. None of these were installed. Blinger uses Expo SDK 58: React 19.3, React Native 0.88.1,
Gesture Handler 3.3 (new hook API), Reanimated 4.7 with react-native-worklets 0.13, TypeScript 6.

## Existing project dependencies

The starting project was a fresh `create-expo-app` on SDK 58. `npx expo install --check` reported every package
SDK-compatible. npm lists newer majors/minors for gesture-handler, reanimated, worklets and TypeScript; they are
intentionally held at the versions SDK 58 pins.
