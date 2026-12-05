# 10 · Email sign-in, gender, goals step and staging mode

Status: approved

## Goal
Anyone can sign in with their email address and a 6-digit code, as well as with Apple or Google. api-blinger sends the code with nodemailer through Resend. Onboarding gains a gender step ("I'm a man / woman" and "Show me") with icon cards, and goals get their own step. Discover shows only people who match both members' choices. Preview and production builds lose the "Explore demo profiles" button. Until launch, the existing Render service runs in staging mode, so labelled fictional profiles appear on the real API and testers and App Review always have someone to see.

## Decisions
**Email sign-in**
- ✅ **Codes, no passwords.** `POST /api/v1/auth/email/start { email }` sends a 6-digit code. `POST /api/v1/auth/email/verify { email, code }` returns the same session as `/auth/:provider` (15-minute access token, single-use 30-day refresh token). No password storage, no reset flow.
- **Codes:** 10 minutes, single use, 5 wrong tries ends the code. A new request replaces the old code. Stored only as an HMAC with `REFRESH_TOKEN_PEPPER` (never the code itself), in an `EmailCode` collection with a TTL index.
- **No account enumeration:** `start` always answers `202` with the same body, whether or not the address has an account. The first successful `verify` creates the account (status `pending`, as for Apple and Google).
- **Limits:** 3 codes per address per 15 minutes and 10 per hour (stays `202`, sends nothing more, logs a hashed address). The existing per-IP auth limiter still applies. Verify allows 10 tries per IP per 15 minutes.
- **Identity:** `providerIssuer: 'email'`, `providerSubject` = HMAC-SHA256 of the normalised address (trimmed, lower-cased; no dot or plus stripping). The address itself goes in the existing restricted `email` field (never selected by default, never logged, never sent to analytics or AI).
- **No account linking:** an email account and an Apple or Google account with the same address are separate members. Linking can come later; doing it safely needs verified provider emails.
- **Re-authentication:** account deletion still needs a sign-in within the last 10 minutes. Email members get a fresh code on the Delete account screen.
- ✅ **Provider: Resend over SMTP with nodemailer.** Host `smtp.resend.com`, port 465 (TLS), user `resend`, password `RESEND_API_KEY`. That uses nodemailer (already a dependency) and keeps the mail provider swappable. The free tier is 3,000 emails a month and 100 a day; anything more needs your approval.
- **Sender domain (your action):** Resend only delivers to people other than you from a domain you've verified in DNS. `blinger.expo.app` belongs to Expo, so you need a domain you control (for example `mail.<yourdomain>`). Until then, Resend's test sender delivers only to your own Resend account address. `MAIL_FROM` is configurable.
- **Email content:** plain text plus minimal HTML. Subject "Your Blinger sign-in code"; body: the code, "It expires in 10 minutes. If you didn't ask for it, ignore this email." No names, no tracking pixels, Resend open and click tracking off, no marketing.
- **Transports:** `MAIL_TRANSPORT=smtp` (Resend) or `log`. `log` prints the code to the server log, for local development only; it is refused when `NODE_ENV=production`. Tests use an in-memory transport.
- **App Review account:** `REVIEW_EMAIL` and `REVIEW_CODE` (both `sync: false` on Render). For that one address the server also accepts the fixed code and sends no email. It is off when either variable is unset. Rotate it after each review.

**Gender and "Show me"**
- ✅ **Gender: Man or Woman only (owner's decision, 2026-12-05).** Recorded risk: it leaves out non-binary adults. That sits uneasily with "welcoming respectful adults of all backgrounds" and may draw complaints or review questions. Revisit before launch. Trans members choose the gender they identify with; nothing asks about or checks sex at birth.
- **"Show me":** Men, Women or Everyone. Needed for Discover to make sense.
- **Matching rule (mutual):** A sees B only if B's gender is in A's "Show me" **and** A's gender is in B's "Show me". The same rule applies to received likes. Already-existing matches are not undone if someone changes their answer later.
- **Visibility:** gender shows on profiles (cards and the match profile, as "Man" or "Woman"). "Show me" is **private**, never shown to anyone, because it can reveal sexual orientation (special category data under UK GDPR). It is used only for the Discover and likes filter, never for ranking, AI, analytics, logs or notifications. The step says this in plain words. Legal review of the lawful basis is needed before launch (recorded in `decisions.md`).
- **Options come from the server:** `GET /profiles/options` gains `genders` and `showMe` with their labels; the app hard-codes nothing.
- **Icon cards:** two large cards with lucide `Mars` and `Venus` and the labels "Man" and "Woman", plus three chips for "Show me". Same brand colours for both cards (`colors.primary` when selected, `surface` otherwise): never colours that stand for a gender (AGENTS.md › Visual system). Radio semantics for screen readers; 48 dp targets.
- **Existing profiles without gender** (test accounts only, since there are no real members): `GET /profiles/me` returns `gender: null`. The app opens a required `profile/gender` screen (full-screen modal, no close) before the tabs. Discovery leaves profiles without gender out and refuses discovery and likes for a viewer without one (`409 PROFILE_INCOMPLETE`).
- Both fields can be changed later in Edit profile.

**Goals step**
- ✅ Goals move out of the Interests step into their own `onboarding/goals` step, as four icon cards with a short line each: Long-term, Something casual, New friends, Still figuring it out. Same rules: at least 1, multi-select, from `options.goals`.
- **New step order:** agreements → birthday → basics → **gender** → **goals** → interests → about → identity → (profile saved) → optional photos.

**Demo and staging**
- ✅ **Staging mode on the current service (option A, owner's decision 2026-12-05):** no second Render service, no second database. The existing `api-blinger` service runs with `DEPLOY_ENV=staging` until launch, then switches to `DEPLOY_ENV=production`. There are no real members yet, so there is no live pool for fictional profiles to mix into.
- **`DEPLOY_ENV`:** `staging` or `production` (default `production`, so a missing value fails safe), with `NODE_ENV=production` either way (same hardening). Fictional profiles (`isFixture`) are shown and `npm run db:seed` runs **only** when `DEPLOY_ENV=staging`; `production` hides them and refuses seeding, as today. Responses carry `X-Blinger-Environment: staging` while in staging mode.
- **Launch switch (must not be missed):** before any real member can sign up, set `DEPLOY_ENV=production` on Render and delete the fixture profiles (`npm run db:unseed`, new; removes only fixture accounts and everything linked to them). Recorded in `docs/release-urls.md` › launch checklist and AGENTS.md. A separate staging service (a second service in the same Blueprint, free plan) can be added then.
- **App builds:** no change. Preview and production both use `https://api-blinger.onrender.com`; `.env.development` stays local.
- **Demo button:** "Explore demo profiles" shows only in development (`__DEV__`) or when `EXPO_PUBLIC_DATA_SOURCE=mock`; it is hidden in preview and production builds. The mock keeps its demo session.
- **Fixtures:** every fictional profile (mock fixtures and `seed-fixtures.ts`) gets a gender and "Show me" spread so any test member sees some profiles. They stay labelled "FICTIONAL DEMO PROFILE".
- **App Review:** the review account (`REVIEW_EMAIL`) signs in to the same service, so in staging mode the reviewer sees labelled fictional profiles. The review notes say they are fictional demo profiles and that the app is pre-launch. After the launch switch, a later submission needs another plan (for example the separate staging service).

## Out of scope
- Passwords, magic links, account linking, changing the email on an account.
- Non-binary or other gender options (owner's decision; revisit).
- Age-range and distance preferences.
- Transactional email other than sign-in codes (no welcome, match or marketing email).
- Push notifications; a paid Resend plan; a custom sending domain (your action).

## Steps

### 1. api-blinger: email codes and mail
**Context:**
- `src/modules/auth/` (`auth.routes.ts`, `auth.service.ts`, `session-tokens.ts`, `auth.openapi.ts`);
- `src/modules/users/user.model.ts` (restricted `email`);
- `src/config/{env,index}.ts`, `render.yaml`, `.env.example`;
- `src/lib/errors.ts`, `src/middleware/rate-limit.ts`;
- nodemailer 10 (already installed; check its current API and types before use, and add `@types/nodemailer` if needed).

**Build:**
1. `src/lib/mailer/`:
   - `Mailer` interface `send({ to, subject, text, html })`;
   - `createSmtpMailer(config)` (nodemailer transport to Resend), `createLogMailer(logger)` (logs the code; dev only), `createMemoryMailer()` (tests).
   - Config: `MAIL_TRANSPORT`, `MAIL_FROM`, `RESEND_API_KEY` (secret). Validation: production needs `smtp` with `RESEND_API_KEY` and `MAIL_FROM`, or email sign-in returns `503 FEATURE_DISABLED`.
2. `email-code.model.ts`: `{ emailHash, codeHash, expiresAt (TTL), attempts, createdAt }`, unique on `emailHash`. Sends are counted in a small `EmailSend` collection with a TTL.
3. `auth.service.ts`: `startEmail(email)` and `verifyEmail(email, code)`, with timing-safe compares and the review account. On success, find or create the user (`providerIssuer 'email'`), save the email, and issue the session through the existing code path.
4. **Routes:** `POST /auth/email/start` and `POST /auth/email/verify`, registered before `/auth/:provider`. Zod: email up to 254 characters, code `^\d{6}$`. Errors: `INVALID_CODE` (wrong, expired or used: one generic message), `CODE_ATTEMPTS` (too many tries).
5. **Docs:** OpenAPI and `docs/decisions.md` › "Email sign-in". `render.yaml`: `MAIL_TRANSPORT=smtp`, `MAIL_FROM` and `RESEND_API_KEY` (`sync: false`), `REVIEW_EMAIL` and `REVIEW_CODE` (`sync: false`).
6. **Tests:**
   - unit: address normalisation and hashing, code HMAC;
   - integration (memory mailer): `start` always `202`; the code arrives; `verify` creates one account and signs in again to the same account; wrong code ×5 ends it; expired; replaced by a newer code; per-address send limit; review account; log transport refused in production; deletion re-auth through an email code; the email never appears in logs.

**Done when:** `npm run check` and the integration tests pass.

### 2. api-blinger: gender, "Show me", discovery filter and staging mode
**Context:**
- `src/modules/profiles/` (model, options, service, routes, openapi);
- `src/modules/matching/matching.service.ts` (discovery, received likes, undo, likes);
- `scripts/seed-fixtures.ts`, `src/config/*`, `render.yaml`.

**Build:**
1. **Profile:** `gender: 'man' | 'woman'` and `showMe: 'men' | 'women' | 'everyone'` (optional in the schema so old profiles still load; required by the `PUT /profiles/me` Zod body). Options gain `genders` and `showMe` with labels. `toProfileView` includes `gender` but never `showMe`; `getMine` returns both.
2. **Matching:** a shared `audienceFilter(viewer)` adds the mutual rule to the discovery, received-likes and undo queries. `POST /likes` on someone outside the rule returns 404, the same as a hidden profile. A viewer without gender gets `409 PROFILE_INCOMPLETE`. Indexes on `(gender, showMe)` where queries need them.
3. **Staging mode:** `DEPLOY_ENV` in `src/config/env.ts` (default `production`) and `config.deployEnv`. `showableFilter()` shows fixtures when `!isProduction || deployEnv === 'staging'`; `seed-fixtures.ts` checks the same rule. Add the `X-Blinger-Environment` header in staging mode. New `scripts/unseed-fixtures.ts` + `npm run db:unseed` removes fixture users, profiles, likes, matches and messages. `render.yaml`: `DEPLOY_ENV=staging` on the existing service, with a comment pointing at the launch switch. Fixtures get genders and "Show me" values.
4. **Tests:**
   - discovery: man/women, woman/men, everyone/everyone, a one-sided match hidden;
   - received likes filtered; like outside the rule → 404; viewer without gender → 409;
   - `showMe` never appears in other members' views;
   - fixtures shown in staging mode and hidden in production mode; seed refused in production mode; unseed removes fixtures only; a missing `DEPLOY_ENV` means production.

**Done when:** `npm run check` and the integration tests pass; `docs/decisions.md` › "Gender and Show me" records the binary choice and the special-category note.

### 3. blinger: email sign-in
**Context:**
- `src/api/{types,blinger-api}.ts`, `src/api/http/http-api.ts`, `src/api/mock/mock-api.ts`;
- `src/features/auth/` (`welcome-screen.tsx`, `session-provider.tsx`);
- `src/features/profile/delete-account-flow.tsx`;
- `src/app/_layout.tsx`.

**Build:**
1. **Contract:** `api.auth.startEmail(email)` and `api.auth.verifyEmail(email, code)`; `AuthProvider` gains `'email'`. Mock: accepts any address and the code `123456`, and says so on screen ("Demo code: 123456") only when the data source is mock.
2. **Screens** (signed-out, in the `!signedIn` guard):
   - `auth/email`: an email field (`keyboardType="email-address"`, `autoComplete="email"`, `textContentType="emailAddress"`), Continue, and a privacy line;
   - `auth/code`: one 6-digit field (`textContentType="oneTimeCode"`, `autoComplete="one-time-code"`, numeric keyboard; spoken as "Code, 6 digits"), "Resend code" after 30 s, "Use a different email", and inline errors.
3. **Welcome:** a "Continue with email" button under Apple and Google (an outline button with a lucide `Mail` icon). The demo button shows only when `__DEV__` or the data source is mock.
4. **Delete account:** for `provider === 'email'`, send a code and verify it in place (same code field) before `DELETE /users/me`.
5. **Tests:** the mock flow, HTTP request shapes, the code-field rules (digits only, 6 long), and demo-button visibility.

**Done when:** typecheck, lint, tests and doctor pass; on the phone, email sign-in works against local api-blinger with `MAIL_TRANSPORT=log` (code read from the server log).

### 4. blinger: gender and goals steps, gate, Edit profile, demo button
**Context:**
- `src/features/onboarding/` (draft, steps, `onboarding-draft.tsx`, `use-onboarding-status.ts`, `goal-picker`);
- `src/app/onboarding/`;
- `src/features/profile/edit-profile-screen.tsx`, `src/features/discovery/profile-card.tsx`, `match-screen.tsx`;
- `eas.json`, `.env.*`.

**Build:**
1. **Gender step:** draft gains `gender` and `showMe`; new step `onboarding/gender` with the two icon cards and the "Show me" chips (`GenderPicker`, `ShowMePicker` in `onboarding/components/`), plus the plain privacy line about "Show me". Basics continues to gender.
2. **Goals step:** new `onboarding/goals` with icon cards (lucide `Heart`, `Coffee`, `Users`, `Compass`; labels and descriptions from options). The Interests step no longer shows goals.
3. **Status and gate:** `useOnboardingStatus` reports `incomplete` when the profile has no gender. The root layout guards a required full-screen `profile/gender` (same pickers, Save; no close). After saving it updates `['me']` and refetches discovery.
4. **Edit profile:** a "You and who you'd like to see" section with both pickers. The card and the match profile show gender in the meta row.
5. **Builds:** no change to `eas.json` or `src/api/server-url.ts`.
6. **Mock:** fixtures get gender and "Show me", the mock discovery applies the same mutual rule, and the demo member is set up.
7. **Tests:** the mutual rule in the mock; draft validation (gender and "Show me" required; at least 1 goal); status `incomplete`; step order.

**Done when:** typecheck, lint, tests and doctor pass.

### 5. Docs and close-out
- **Privacy screen:** email (sign-in only, never shown, no marketing); gender (shown on your profile); "Show me" (private; used only to choose who you see and who sees you).
- **`docs/release-urls.md`:**
  - App Store: Email Address and Gender (collected, linked, App Functionality); check at the time whether "Show me" counts as Sensitive Info.
  - Play Data safety: Personal info › Email address, Personal info › Gender (and "Sexual orientation" for "Show me" if Play's definitions cover it; checked at the time).
  - Review notes with the review email and code (you fill in), saying the profiles shown are fictional demos and the app is pre-launch.
  - Resend domain setup steps.
  - **Launch checklist:** set `DEPLOY_ENV=production`, run `npm run db:unseed`, rotate `REVIEW_CODE`, check Discover shows no fictional profiles.
- AGENTS.md updates (below); the plan index; `## Result`.

## Verification
- **api-blinger:** `npm run check`; `npm run test:integration -- --maxWorkers=1 --no-file-parallelism`.
- **blinger:** `npm run typecheck`, `npm run lint`, `npm test -- --runInBand`, `npm run doctor`.
- **On the phone (local API, `MAIL_TRANSPORT=log`):**
  1. Continue with email → code from the log → onboarding shows gender then goals → profile saved → photos step.
  2. Wrong code 5 times → "Too many tries"; resend works after 30 s.
  3. Two test members: woman/men and man/women see each other; woman/women and man/women don't.
  4. Edit profile changes "Show me" and Discover updates.
  5. An old test account without gender sees the required gender screen.
  6. Delete account as an email member asks for a fresh code.
- **Resend (once your domain is verified):** a code arrives at a real inbox; the message has no tracking links.
- **Staging mode on Render (after you set `DEPLOY_ENV=staging` and run `npm run db:seed` against it):** a preview build signs in, Discover shows fictional profiles labelled as such, and responses carry `X-Blinger-Environment: staging`. Locally, with `DEPLOY_ENV=production` and `NODE_ENV=production`, fictional profiles are hidden and seeding is refused.

## AGENTS.md updates
- **Auth:** add email codes (`/auth/email/start` and `/verify`, Resend over nodemailer SMTP, `MAIL_TRANSPORT`, no enumeration, limits, no account linking, review account), and email re-auth for deletion. Replaces "Apple and Google" as the only sign-in methods.
- **Profiles and onboarding:** new step order; required gender (Man or Woman, owner's decision with risk recorded) and private "Show me"; the mutual matching rule; the `profile/gender` gate; goals on their own step.
- **Self-identification:** unchanged (stays optional, consent-based and separate; "Show me" is not self-identification and is never combined with it).
- **Data:** `DEPLOY_ENV` (staging mode on the current service until launch; fixtures and seeding only in staging mode; the launch switch and `db:unseed`); the demo button only in dev or mock.
- **Navigation:** `auth/email`, `auth/code`, `onboarding/gender`, `onboarding/goals`, `profile/gender`.

## Result
Built 2026-12-05. Status stays **approved** until the on-phone and Render checks above are done (as with plan 09).

- **api-blinger:** email codes (`/auth/email/start`, `/auth/email/verify`, Resend over nodemailer SMTP, `MAIL_TRANSPORT`, per-address limits, 5 tries, review account); profile `gender` and private `showMe`, required by `PUT /profiles/me`; the two-way rule on discovery, received likes, likes and undo (`src/modules/matching/audience.ts`), `409 PROFILE_INCOMPLETE`; `DEPLOY_ENV` staging mode (`config.fixturesAllowed`, `X-Blinger-Environment`), fixtures with gender, `npm run db:unseed`; OpenAPI regenerated; `docs/decisions.md` "Email sign-in" and "Gender, Show me and staging mode".
- **blinger:** `auth.startEmail`/`verifyEmail` (HTTP and mock, code 123456); `auth/email` screen; "Continue with email" on Welcome; demo button only in dev or mock; email re-auth in Delete account; `onboarding/gender` (Mars/Venus cards, Show me chips) and `onboarding/goals` (icon cards), goals removed from interests, 8 steps; `incomplete` status and the required `profile/gender` screen; gender in Edit profile, cards, match profile and the Profile tab; mock two-way rule (`src/api/audience.ts`); privacy screen sections; `docs/release-urls.md` plan 10 section and launch checklist; AGENTS.md.
- **Change after building (owner's decision, 2026-12-05):** codes are sent from Gmail through nodemailer with `EMAIL_USER` + `EMAIL_APP_PASSWORD`, copying api-oq-agile-athletes, instead of Resend. `RESEND_API_KEY` and `MAIL_TRANSPORT=smtp` are gone (`MAIL_TRANSPORT` is now `gmail` or `log`). The Resend sections above are kept as history.
- **Deviation:** `auth/email` and the code entry are one screen with two phases instead of `auth/email` + `auth/code`, so the email address never goes into a route param or URL.
- **Verified:** api-blinger `npm run check` (112 unit tests) and integration tests (92, `--maxWorkers=1 --no-file-parallelism`); blinger typecheck, lint, 159 jest tests, expo-doctor 20/20. Not yet run on a phone or against Render.
