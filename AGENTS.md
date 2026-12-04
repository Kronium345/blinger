# AGENTS.md — Blinger

Expo SDK 58 / React Native 0.88 / TypeScript app. Prioritise mobile-first patterns, performance, accessibility and cross-platform behaviour. Backend: `../../api-blinger` (Node.js, Express, MongoDB, Zod; deployed on Render at `https://api-blinger.onrender.com`). Its OpenAPI (`docs/openapi.json`) and `docs/decisions.md` are the contract.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. Before writing code that touches an Expo, EAS or React Native API:
1. Read the `expo` major version in `package.json` (58).
2. Fetch the matching docs: `https://docs.expo.dev/versions/v58.0.0/`, or https://docs.expo.dev/llms.txt for anything else. Never answer from memory.
3. Load the matching skill first: Expo skills (`expo-*`, Claude Code plugin; copies for other agents in `.agents/skills/`), Argent skills (`argent-*`) for driving simulators/emulators.

Versions that differ from older tutorials: Gesture Handler **3** (hook API: `usePanGesture({ onActivate, onUpdate, onDeactivate })`; `Gesture.Pan()` is legacy), Reanimated **4** + `react-native-worklets` (`scheduleOnRN`, not `runOnJS`; `.get()/.set()` on shared values), TypeScript **6** (no automatic `@types/*`: list them in `tsconfig.json` `types`), `Tabs` from `expo-router/js-tabs`, `NativeTabs` from `expo-router/native-tabs`.

## Commands

```bash
npx expo install <package>  # ALWAYS instead of npm install for app deps (SDK-compatible versions)
npm start                   # expo start (dev client or Expo Go)
npm run typecheck           # tsc --noEmit
npm run lint                # expo lint (ESLint 9 flat config)
npm test                    # jest-expo unit tests
npm run doctor              # expo-doctor
npm run generate:icons      # re-render logo/wordmark SVGs, icon, splash, favicon, then Android adaptive icons
```
Run typecheck, lint, tests and doctor before declaring any task done. On this 8 GB Windows machine Metro exports can run out of memory: add `--max-workers 1` to `expo export`.

## Project decisions (Phase 1)

- **Structure:** routes only in `src/app/` (thin files that re-export screens). Features in `src/features/{auth,discovery,matches,coach,membership,legal,profile,safety}/`, backend contract in `src/api/`, theme in `src/theme/`, shared UI in `src/components/ui/`, brand in `src/components/brand/`, infrastructure in `src/lib/`. Business logic stays out of components and is unit-tested (`__tests__/` next to the code).
- **Navigation:** root `Stack` with `Stack.Protected`, driven by the session and `useOnboardingStatus()` (`src/features/onboarding/use-onboarding-status.ts`, the shared `['me']` query): signed-out → `welcome`; signed in without a profile (`needed`) → `onboarding/*` (agreements, birthday, basics, interests, about, identity); refused as under 18 (`underage`) → `underage` only; any signed-in member → `legal/[doc]` and `account/delete` (modals); `complete` → `(tabs)` (Discover, Matches, Coach, Profile), `paywall` (full-screen modal), `profile/edit` and `profile/privacy` (modals) and `safety/[profileId]` (form sheet). `index` redirects by the same status; the root layout shows the loading screen while the profile loads and `ProfileLoadError` if it fails. Public pages `support`, `privacy` and `delete-account` sit outside both guards; the root layout skips the session loading gate for them, and their titles come from `generateMetadata()` in the route file (SDK 58 static output ignores `expo-router/head`). `NativeTabs` on iOS/Android; `(tabs)/_layout.web.tsx` uses JS tabs because NativeTabs' web panel collapses full-height screens.
- **Data:** screens call only `useSession().api` (a `BlingerApi`, `src/api/blinger-api.ts`). `EXPO_PUBLIC_DATA_SOURCE=api` is the default (`.env.development` and `.env.production`); `.env.local` may set `mock` for in-memory fictional fixtures. The URL comes from `resolveApiUrl()` (`src/api/server-url.ts`, same approach as oq-agile-athletes): `.env.development` → `http://localhost:5000` (rewritten to `10.0.2.2` on the Android emulator and to Metro's LAN host on a phone), `.env.production` and `eas.json` preview/production → Render. Types in `src/api/types.ts` match the server exactly; the mock keeps the same shapes, limits and error codes. Error handling uses `ApiError.code` (`QUOTA_EXCEEDED` with `quotaDetails()`, `PLUS_REQUIRED`, `PREMIUM_STATE_UNAVAILABLE`, `REAUTH_REQUIRED`, …). Demo sessions always use the mock (the demo member starts onboarded; mock Apple/Google members start without a profile). Server state via TanStack Query (in-memory only).
- **Profiles and onboarding:** every choice comes from `GET /profiles/options` (areas, interest groups, goals, prompts, Terms version, limits); the app never hard-codes them. Required: Terms acceptance, date of birth, name, area, 1+ goal and 3+ interests (up to 3 custom tags); bio and prompt optional. Nothing is saved until the last step (`PUT /profiles/me`); onboarding answers live in an in-memory draft, never AsyncStorage. The birthday step calls `POST /profiles/me/age-check`; under 18 is recorded server-side (`UNDERAGE`) and is permanent. DOB is private, locked after onboarding (`DOB_LOCKED`), and other members see only the age. Area is an `areaId` from the server list, chosen by hand or by `expo-location` (foreground, lowest accuracy, nearest centre worked out on the device): coordinates never leave the device, and Android blocks precise and background location. The API refuses discovery and likes with `PROFILE_REQUIRED` until onboarding is done (Coach is metered and only offered afterwards). Profile text is checked server-side for links, handles, phone numbers and a blocklist (`INVALID_TEXT`); this is a stopgap until moderation exists.
- **Self-identification and consent:** optional, under explicit consent for the current `consentVersion` (`CONSENT_OUTDATED` if it changed), stored only in api-blinger's `SelfIdentification` collection. Never shown on a profile, never used for discovery, matching, ranking, AI, analytics, logs or notifications; withdrawal (Profile › Privacy) hard-deletes it at once and keeps the consent record. Treat as special category data: any new use needs a new consent version and legal review.
- **Auth:** Apple (`expo-apple-authentication`) and Google (`@react-native-google-signin/google-signin`, lazy-loaded, hidden in Expo Go) return a provider ID token → `POST /auth/:provider` → a session issued by api-blinger (15-minute access token, single-use 30-day refresh token), stored only in SecureStore. The **server** verifies provider tokens; the mock does not. `sessionBridge` (`src/api/session-bridge.ts`) holds the tokens: the HTTP client refreshes once on a 401 (one refresh shared by concurrent requests, same Idempotency-Key on the retry) and the session provider saves the rotated session, or signs out locally when the server ends it. Sign-out sends `/auth/logout { refreshToken }`. Account deletion needs a sign-in from the last 10 minutes, so the app signs in with the provider again, then calls `DELETE /users/me`. Google needs `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` / `_IOS_CLIENT_ID` and a development build; the iOS URL scheme comes from `plugins/with-google-sign-in-ios-scheme.js`.
- **Design system:** tokens in `src/theme/` (`colors` semantic roles over `palette`, `spacing`, `radius`, `typography`, `motion`, `touchTarget`). No hex outside `src/theme/` and `scripts/`. Text through `AppText`; buttons through `Button`. `tw` (twrnc) is bound to the same tokens (`bg-primary`, `p-screen`, `rounded-xl`); use either `tw` or `StyleSheet` with tokens, never raw values. Every new text/fill pairing gets a row in `src/theme/__tests__/contrast.test.ts`. Light mode only for now. System fonts.
- **Brand:** original heart (golden-sand left half, terracotta right half) with a cream four-point sparkle, on espresso; no flame. Its shapes and the stroke-drawn wordmark live only in `src/components/brand/brand-geometry.ts` (no colours there; they come from `palette`). Use `BlingerLogo`, `BlingerWordmark`, `BlingerBrandHeader` (tone `light`/`dark`) and `BrandedLoadingScreen`; on cream or white the logo sits in its espresso tile (`tile`). Editable masters are in `assets/branding/`. After changing the geometry or palette, run `npm run generate:icons`. Icons are `lucide-react-native` (tabs use SF Symbols / Material). Google "G" in `assets/branding/google-g.svg` is Google's mark, used only on the Google sign-in button per their branding rules.
- **Icon and splash:** `icon.png` is opaque (iOS rejects transparency). The Android adaptive background and the splash background are espresso `#291A23`; the splash uses `imageWidth` 200 and `contain`. The Android logo scale (48% in `scripts/generate-android-adaptive-foreground.mjs`) and the splash mark size both assume the logo's farthest point is 61.3% of its size from centre, and `brand-geometry.test.ts` enforces that. The native splash is held at module scope in `src/app/_layout.tsx` and hidden on the first real screen's layout; `BrandedLoadingScreen` mirrors it while the session is read (`loadSession` gives up after 4 s; 8 s failsafe). Icon and splash changes need a new native build; Expo Go is not authoritative.
- **Discovery:** `SwipeDeck` (only the top card takes gestures; velocity-projected commit; reduced motion = no fly-off) plus equivalent Like/Pass buttons and screen-reader actions. Cards lead with goals, Common Ground (`findCommonGround`: shared interests and goals only) and a prompt; every card has report/block. Fixture art is abstract (`ProfileArt`), never faces or skin tones.
- **Membership (Blinger Plus):** api-blinger is the only authority for premium access; RevenueCat is billing truth behind it, and store SDK events only trigger a refetch. Flow: signed in → `GET /users/me` → `Purchases.logIn(billingId)` (an opaque UUID, never the user ID or email, never sent back to the API); after a purchase or restore → `POST /subscriptions/sync`, then poll `/subscriptions/me` (`confirm-plus.ts`, 1/2/4/8/15 s) before saying "still confirming"; signed out → `Purchases.logOut()`. What the app shows comes only from `/subscriptions/me` (state, capabilities, `catalog` of both plans: the paywall never hard-codes limits) and `/usage/me` (`quotas.likes.daily`, `quotas.undo.daily`, `quotas.sparkCoach.monthly`/`.daily`). Billing sits behind `BillingClient` (`src/lib/billing/`): RevenueCat in native builds with `EXPO_PUBLIC_BILLING_SOURCE=revenuecat` and a public key, otherwise the simulated store (which refuses purchases against the real API). Only public SDK keys in the app; secret keys stay on the server. Paywall honesty: prices from the store, plain cancel/restore/manage, no countdowns or pressure copy; safety, matching, chat and privacy are never gated.
- **Legal and store:** public routes `/support`, `/privacy` and `/delete-account` (web at `https://blinger.expo.app`). `SUPPORT_EMAIL`, the privacy policy URL and terms URL live in `src/lib/app-info.ts`. In-app deletion is Profile → Delete account (`account/delete`). The App Store listing is `store.config.json` (EAS Metadata); Play Console fields and deploy commands are in `docs/release-urls.md`.
- **Notifications:** `expo-notifications`, local only, opt-in from Profile, generic text with no names or messages. Foreground notifications and in-app events show the Dynamic Island banner (`showBanner`, `src/lib/notifications/banner.ts`; component ported from havenly/oq-agile-athletes in `src/components/ui/dynamic-notifications/`, Skia + expo-blur; plain banner on web). Push tokens come later with api-blinger.
- **Provenance:** keep `assets/ATTRIBUTIONS.md` current when adding assets. The repo has no licence or third-party notice files (owner's decision); the swipe deck is an original implementation, not copied code.

## Mission and scope
Build an original adult dating app celebrating Black and redheaded communities and welcoming respectful adults of all backgrounds. Working tagline: **Different roots. Real connections.** Use voluntary self-identification, allow overlapping identities, and never infer ethnicity from photographs or names. Do not gate membership on race or hair colour. These are proposed product decisions, not confirmed requirements. Target iOS and Android; UK pilot is a hypothesis, not an established market.

## Source baseline
- Reference: https://github.com/VadimNotJustDev/TinderClone (MIT, copyright 2021 Vadim Savin). Technical reference only: do not copy its code. If substantial code is ever reused, its MIT licence and copyright notice must be added back to the repository.
- Tutorial: https://www.youtube.com/watch?v=n1o9sEiiydo (direct video could not be opened during research).
- Backend series: https://www.youtube.com/watch?v=Wt8jo1znYWA (part 2, AWS Amplify), https://www.youtube.com/watch?v=-TvKK5Mo__s (part 3).
- Repository package.json lists React 17.0.1, React Native 0.64.2, gesture-handler ^1.10.3, Reanimated ^2.0.0; it is a bare RN JavaScript project, not a modern Expo project. Do not install these versions into a new Expo project. No backend dependency is present in the inspected package manifest.
- Clone separately as a reference: `git clone https://github.com/VadimNotJustDev/TinderClone.git blinger-reference`. Create a fresh app: `npx create-expo-app@latest blinger`. Use current compatible Expo SDK, TypeScript, Expo Router, `npx expo install` for native dependencies, and `npx expo-doctor`. Verify current setup docs before choosing Reanimated configuration. Use development builds as needed. Do not copy native folders, old lockfile or Babel config wholesale.

## Product differentiation
- Spark: original swipe discovery with equivalent accessible Like/Pass buttons; cards show goals and shared interests, not just photos.
- Common Ground: compatibility explanations from mutually disclosed interests, goals and preferences; no race-based scoring. Let users edit inputs and opt out.
- Break the Ice: matched adults optionally answer a shared prompt privately, reveal both responses when both submit, allow skip and normal chat. Never force disclosure.
- Safety: report/block from cards, matches, messages and profiles; unmatch; moderation queue and appeal process; adult-only safeguards; no public hot-or-not rankings, random anonymous chat or explicit content.
- Circles and events are post-MVP only; do not add unmoderated UGC.
- No Tinder name, flame icon, copy, screenshots, proprietary artwork, or pixel-identical layouts. A demographic reskin is not sufficient under Apple 4.3(b).

## Visual system
Use semantic tokens in `src/theme/` (or project-equivalent). Proposed warm editorial look, not skin-tone coding.
| Token | Hex | Use |
|---|---|---|
| ink | #291A23 | Main text, dark brand surface |
| copper | #A44825 | Primary action with cream text |
| copperLight | #C66C3B | Decorative highlights, not small text on cream |
| cream | #FFF2DD | Main background, text on ink |
| sand | #F3D0A6 | Secondary surfaces |
| plum | #69445D | Secondary action, text on cream |
| sage | #28634E | Success/like |
| error | #A52F40 | Errors, destructive actions |
| white | #FFFFFF | Cards |
Use WCAG AA contrast checks (4.5:1 normal text, 3:1 large text), dynamic type, 44pt iOS/48dp Android targets, reduced motion, screen-reader labels and non-colour status cues. Never use colours to classify people. Prefer system font or licensed Manrope/DM Sans; verify font licenses. Original heart/spark motif, no flame. Use a restrained copper/cream/ink palette with generous whitespace. Avoid photo-only ratings.

## Uploaded archive audit (done in Phase 1, see docs/tutorial-asset-audit.md)
`TinderAssets.zip` contains `TinderAssets/TinderPresentation.pdf` (not reviewed), `icons.txt`, `assets/images/LIKE.png`, `assets/images/nope.png`, `assets/data/users.js`, and macOS metadata. No local profile photos or full app source found in archive. `users.js` contains five fixtures, including duplicated Vadim and public figures Elon Musk, Zuck and Jeffrey Bezos, with external S3 URLs. Replace all names, bios, URLs and IDs with fictional test fixtures; never publish these as genuine users. Replace LIKE/nope graphics with accessible original text/vector controls. `icons.txt` includes Tinder icon and undo/cross/star/heart/flash references; replace Tinder branding, select original navigation/actions, and verify icon names against installed Expo icon library. Remove __MACOSX and .DS_Store. Presentation content not audited; do not assume rights to its imagery.

## Images and licensing
Unsplash is suitable for visual research, backgrounds and licensed editorial-style imagery. Recognizable people may need separate permission, especially when presented as dating users or endorsers. Never populate a live dating pool with stock photos or fake profiles. Use consented adult models or clearly marked synthetic/illustrated test fixtures in isolated review/demo environments. Maintain `assets/ATTRIBUTIONS.md` with source URL, photographer, license/date, model release and approved usage. Candidate reference pages (not cleared for dating profile use):
- https://unsplash.com/s/photos/black-woman-portrait
- https://unsplash.com/s/photos/black-man-portrait
- https://unsplash.com/s/photos/red-hair
- https://unsplash.com/photos/woman-with-red-curly-hair-and-freckles-smiling-H9gsDnEwNkw
- https://unsplash.com/photos/a-close-up-of-a-woman-with-red-hair-qtptQD9vaEQ
- https://unsplash.com/s/photos/coffee-date
- https://unsplash.com/terms
No assets downloaded or releases verified. Use original vector onboarding illustrations or released imagery in production. Store private user uploads separately from bundled assets.

## Architecture (proposed)
Mobile: Expo + TypeScript, Expo Router, compatible Gesture Handler/Reanimated, TanStack Query, lightweight local UI state; use Expo SecureStore for refresh credentials and avoid storing sensitive profiles in unencrypted persistent caches. API: Node.js supported LTS, Express, TypeScript, MongoDB/Mongoose, Zod validation, object storage (private S3-compatible bucket), Socket.IO only if needed, background worker for moderation and notifications. Managed authentication preferred; otherwise use strong password hashing, short access tokens, rotating refresh tokens with hashed storage and revocation. Never ship backend secrets in EXPO_PUBLIC variables. Use TLS, server-side authorization, request rate limits and redacted logs. Keep environment examples secret-free.

Suggested structure (adapt after inspecting actual repo): `app/`, `src/features/{auth,profiles,discovery,matches,chat,safety}/`, `src/{api,theme,components}/`, `assets/`, `server/src/{routes,services,models,middleware,workers}/`, `docs/`. Separate mobile/server env and test databases. Keep business logic out of UI components.

Data model: User (auth ID, adult eligibility, status), Profile (display name, age display, bio, coarse location, approved photo references, interests, goals), Consent (purpose, version, timestamp, withdrawal), optional sensitive self-identification stored with restricted access, Preference (age range, distance, goals), Like (actor/target unique pair), Match (canonical sorted pair unique index), PromptResponse (match/member unique pair), Message (match, sender, body, timestamp), Block, Report, ModerationAction, RefreshSession. TTL only where retention policy allows. Do not expose DOB, exact location or private identity data through discovery. Use geospatial indexes for approximate nearby discovery if required. No sensitive attributes in analytics or push payloads.

REST sketch: `/v1/me`, `/v1/me/profile`, `/v1/me/consents`, `/v1/discovery`, `/v1/likes`, `/v1/matches`, `/v1/matches/:id/messages`, `/v1/matches/:id/prompts`, `/v1/blocks`, `/v1/reports`, `/v1/media/uploads`, `/v1/me/deletion`. Validate input, derive actor from authenticated session, check membership and blocks on every read/write/socket join, paginate, rate-limit, return consistent errors. Reciprocal likes create one match atomically (unique index/transaction); test concurrent likes. Blocking removes both parties from discovery and disables existing chat immediately. Media uploads require size/type checks, metadata stripping, quarantine, moderation and signed access; do not expose public bucket. Push notifications opt-in and generic. Provide export/deletion and documented retention, with limited justified safety retention.

## Release and compliance gates
- Apple: https://developer.apple.com/app-store/review/guidelines/ — 1.2 UGC safeguards, 4.1 copycats, 4.3(b) meaningful differentiation, 5.1 privacy/account deletion, 4.8 login when applicable, 3.1 payments where applicable. Verify current age rating and review rules at submission. Provide reviewer credentials, clearly labelled seeded demos, screenshots and a video explaining Common Ground and prompt flow. No approval guarantee.
- Google Play: https://support.google.com/googleplay/android-developer/answer/14747720 and https://support.google.com/googleplay/android-developer/answer/16838200 — child safety standards, published CSAE prohibition, in-app reporting, safety contact and restrict minor access for core dating apps. Verify latest Data safety and account deletion requirements. Repetitive content can also be rejected.
- UK GDPR: https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/lawful-basis/a-guide-to-lawful-basis/special-category-data — racial/ethnic origin and sexual orientation are special category data. Document Article 6 lawful basis and Article 9 condition; explicit consent is a candidate only when valid and freely given. Make collection optional, granular, revocable; do not infer sensitive traits. Assess DPIA, UK Online Safety Act/Ofcom applicability and equality law with qualified advice before launch. Set retention, privacy notice, terms, community guidelines and moderation operations. Adults only; self-declared DOB is not proof of age; assess proportionate age assurance. No real user data until safeguards operational.

## Delivery order and tests
1. Validate demand with opt-in landing page and interviews; test brand perception and local match density; do not claim active users that do not exist. Check UKIPO/trademarks and domain/handles.
2. Scaffold clean Expo app; establish theme and navigation; port only useful gestures from reference; create clearly labelled fictional fixtures.
3. Build distinctive discovery, shared interests and mutual prompt prototype; test with consenting adults.
4. Build API, auth, private media, consent, profiles and matching; implement block/report before live chat. Add moderation tools and operational procedures.
5. Test chat, deletion, consent withdrawal, authorization, concurrent likes, blocked users, upload abuse, accessibility and offline/error states. Unit + API integration + device E2E; run lint, typecheck, tests and expo-doctor before claiming success. Add CI; document commands actually available in repository.
6. Closed beta in one market, measure genuine opt-in signups, active local match density, reciprocal matches and conversation quality; avoid collecting sensitive analytics. Submit a complete differentiated MVP; no monetization until core value and compliance validated.

## Agent working rules
Inspect files before edits; propose small scoped changes and maintain existing conventions. Never invent existing files or pretend commands succeeded. Do not run destructive commands or deploy without approval. Do not commit secrets, real user photos or sensitive data. Do not silently change product scope, add paid services or infer personal characteristics. Explain migrations, tradeoffs, tests actually executed and remaining blockers. Do not claim store approval, trademark clearance, image releases or production readiness without evidence.

## How we build features

For a new feature or a change across several files (small fixes skip this). Plans live in `prompts/` — read `prompts/AGENTS.md`.
1. **Understand.** Read the code involved and the current docs/skills for the APIs you'll use.
2. **Ask.** Batch real decisions (scope, visible behaviour, data shape) into one round of questions with options, recommended first.
3. **Plan.** Copy `prompts/TEMPLATE.md` to `prompts/NN-feature-name.md` and fill it in, self-contained.
4. **Stop and wait** for approval before writing app code; then set `Status: approved`.
5. **Build** step by step, keeping the app working after each step.
6. **Close out:** run Verification, add `## Result`, set `Status: done`, and move lasting decisions into this file (replace outdated rules rather than appending).

## Reporting

End code-changing work with: **Done** (outcome + files), **Verified** (each check ✅/❌ with evidence; never ✅ without running it), **You need to** (actions only the user can take), **Test it yourself** (steps ending in `Expected:`), **Notes** (defaults, trade-offs, follow-ups).
