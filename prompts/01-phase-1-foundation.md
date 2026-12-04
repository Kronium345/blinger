# 01 · Phase 1: foundation, design system, welcome and discovery

Status: done

## Goal
A member can open Blinger, see an original welcome screen, sign in (Apple/Google in a dev build, or a local demo session), and swipe or tap Like/Pass through clearly labelled fictional profiles that explain Common Ground, with report/block on every card. All of it runs on a mock data layer that can later point at api-blinger.

## Decisions
- Keep the existing `create-expo-app` SDK 58 project; remove template screens and assets. Do not install the tutorial's RN 0.64 / RNGH 1 / Reanimated 2 versions.
- TypeScript strict, Expo Router (`src/app/`), React Compiler on, typed routes on.
- Gesture Handler 3 hook API + Reanimated 4 + worklets for the swipe deck; swipe physics as pure, tested worklets.
- Copper & Cream tokens in `src/theme/`, WCAG AA checked by a unit test; twrnc bound to the same tokens. System fonts. Light mode only.
- Original brand mark (heart + four-point spark, no flame), icons and splash rendered by `scripts/generate-brand-assets.mjs`.
- Tutorial fixtures (real developer and public figures, remote photos) replaced by 8 invented profiles with abstract generated art and a visible "Fictional demo profile" label. No ethnicity/hair data on fixtures.
- `BlingerApi` interface with mock and HTTP implementations, chosen by `EXPO_PUBLIC_DATA_SOURCE`. Routes follow the AGENTS.md REST sketch under `/v1`.
- Apple/Google hooks adapted from oq-agile-athletes; provider token → backend → Blinger session in SecureStore. Google is hidden in Expo Go.
- Dynamic Island banner + local-only expo-notifications setup adapted from havenly; opt-in only; generic notification text.
- Argent MCP installed locally (`argent init --local`), Argent skills in `.claude/skills` and `.agents/skills`, Expo skills copied to `.agents/skills` for non-Claude agents.
- Jest via `jest-expo` for unit tests; ESLint 9 via `eslint-config-expo` (ESLint 10 is not yet supported by it).
- Bundle IDs `com.kronium.blinger` (iOS and Android), following the owner's other apps.

## Out of scope
Backend, real auth verification, profile editing, photo upload, self-identification fields, matches list, chat, Break the Ice prompts, push tokens, analytics, monetisation, dark mode, custom fonts, E2E tests.

## Steps
### 1. Foundation
Install SDK-compatible deps with `npx expo install`; configure `app.json` (name, bundle IDs, light mode, plugins, splash), `.env.example`, tsconfig `types`, jest, ESLint. Remove template code and assets.
### 2. Design system
`src/theme/{colors,tokens,tw,index}.ts`, contrast test, `AppText`, `Button`, `Chip`, `Screen`, `EmptyState`, brand mark and wordmark, generated icons/splash.
### 3. Data layer
`src/api/` types, interface, mock with fixtures and tests, HTTP client, env selection; TanStack Query client.
### 4. Auth and navigation
Session provider + SecureStore storage, Apple/Google hooks (+ web stubs), protected root stack, welcome screen, tabs.
### 5. Discovery and safety
Common Ground, swipe physics (tested), profile art, profile card, swipe deck, Like/Pass buttons, discovery hook, safety sheet.
### 6. Notifications and agent tooling
Dynamic Island port, banner bridge, local notifications, web fallback; Argent, skills, prompts folder, AGENTS.md, notices.

## Verification
`npm run typecheck`, `npm run lint`, `npm test`, `npm run doctor`; `npx expo export` for Android and web; web preview: welcome → demo → like (match banner on Amara/Fionn/Nia) → pass → report and block → sign out.

## AGENTS.md updates
"Project decisions (Phase 1)" section added; "Expo has changed" section now names the Gesture Handler 3 / Reanimated 4 / TypeScript 6 differences; commands updated to npm scripts.

## Result
- Typecheck ✅, lint ✅, 40 unit tests ✅ (contrast, twrnc tokens, mock API rules, Common Ground, swipe physics), expo-doctor 20/20 ✅, Android and web exports ✅ (`--max-workers 1`; default workers ran out of memory on this machine).
- Web preview checked in Chrome: welcome, demo sign-in, deck, Like buttons (match banner on Fionn), banner on report, pointer swipe to pass, snap-back, report → block → banner → card removed, sign out → sign in.
- Not checked: iOS/Android devices (no device or emulator was run), Apple/Google sign-in (needs a dev build and OAuth client IDs), the Skia Dynamic Island banner on native, reduced-motion and screen-reader behaviour on device.
