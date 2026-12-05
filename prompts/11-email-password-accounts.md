# 11 · Email and password accounts, toasts and the photos step

Status: approved

## Goal
Anyone can create a Blinger account with an email address and a password (confirmed once with a 6-digit code), sign in with them, and reset a forgotten password, as in oq-agile-athletes. Form messages appear as toasts. Right after onboarding, the member is taken to "Add your photos" as the last onboarding step and can take or choose photos straight away.

## Decisions
- **Password replaces code sign-in.** Email + password for sign-up and sign-in. The 6-digit code (plan 10's code store, Gmail mailer and limits) is reused for two things only: confirming the address at sign-up and "Forgot password". `POST /auth/email/start` and `/auth/email/verify` (code-only sign-in) are removed.
- **Confirm the address at sign-up:** sign-up sends a 6-digit code; the account is created only when the code is entered. Nothing is stored for an unconfirmed sign-up except the pending code record (TTL 10 minutes).
- **No enumeration:** sign-up always answers "Check your email". If the address already has an account, that email says "You already have a Blinger account: sign in or reset your password" instead of a code. Sign-in failures always say "Wrong email or password". Forgot password always answers 202.
- **Password rules:** 10–128 characters, nothing else required; leading and trailing spaces kept (passwords are not trimmed); a show/hide toggle; no "confirm password" field (the toggle replaces it). Copy suggests a passphrase.
- **Hashing:** bcryptjs (as oq), cost 12, in `passwordHash` on the user, `select: false`, never logged or returned. Sign-in compares against a fixed dummy hash when the account doesn't exist, so timing doesn't reveal accounts.
- **Wrong passwords:** per account, 10 failures in 15 minutes → `429 TOO_MANY_ATTEMPTS` for 15 minutes (counted by email HMAC, so it also works for unknown addresses); plus the existing per-IP auth limiter.
- **Sessions:** unchanged (15-minute access token, single-use 30-day refresh token, SecureStore). Not oq's single JWT.
- **Password reset:** `forgot` emails a 6-digit code (10 minutes, 5 tries, same send limits); `reset` takes email + code + new password, ends every existing session for that account, and returns a fresh session.
- **Identity:** email accounts keep `providerIssuer: 'email'` and `providerSubject` = HMAC of the normalised address (plan 10), so the plan 10 code-only accounts become password accounts by using "Forgot password". No linking with Apple or Google accounts that share an address.
- **Account deletion:** email members re-enter their password (a fresh sign-in meets the 10-minute recent-auth rule).
- **App Review:** `REVIEW_EMAIL` + `REVIEW_PASSWORD` (10+ characters) replace `REVIEW_CODE`. That address signs in with that password without sign-up; no email is sent. Rotate after review.
- **Name at sign-up:** not asked. Sign-up is email and password only; onboarding asks for the name shown on the profile, as now.
- **Toasts:** `react-native-toast-message` (JavaScript only, installed with `npx expo install`), as in oq, for form results and errors ("Wrong email or password", "Account created", "Password updated"). Custom success/error/info layouts in Blinger tokens (no hex), icon plus text so state never relies on colour, `accessibilityLiveRegion="polite"` / announced to screen readers, top position inside the safe area. The Dynamic Island banner (`showBanner`) stays for matches and app events.
- **Apple and Google** sign-in are unchanged.
- **Photos step:** stays optional (AGENTS.md: photos are optional), but is presented as the last onboarding step, "Step 9 of 9 · Add your photos", opened straight after the profile saves, with camera, library and "Skip for now". Uploads still need the saved profile (server rule), which is why it comes after the save. Say if you want at least one photo required instead.
- **Native build:** this plan adds no native code. A new development build is needed only if the phone's build predates plan 09 (camera, image picker and image manipulator).

## Out of scope
- Magic links, passkeys, "remember me" toggles, password strength meters and breached-password checks (possible later).
- Changing your email address or password from Profile while signed in (later plan); for now, sign out and use "Forgot password".
- Linking an email account with Apple or Google.
- Making photos required; photo moderation.
- Moving off Gmail (before launch, separate change).

## Steps

### 1. api-blinger: passwords, sign-up confirmation and reset
- `npm install bcryptjs` (it ships its own types; check, else add `@types/bcryptjs` as a dev dependency).
- `user.model.ts`: `passwordHash: { type: String, select: false }`. Deletion removes it with `verifiedEmail`.
- `email-code.model.ts`: add `purpose: 'signup' | 'reset'` (unique index on `emailHash` + `purpose`) and, for sign-up, `pendingPasswordHash` (`select: false`, deleted with the code). New `email_failures` collection `{ emailHash, at }` with a 15-minute TTL for wrong-password counting.
- `email-sign-in.ts` → keep `normaliseEmail`, `hashEmail`, `hashCode`, `newCode`, `sameSecret`, limits; add `PASSWORD_MIN = 10`, `PASSWORD_MAX = 128`, `hashPassword`, `checkPassword` (bcryptjs, cost 12, dummy hash), and two emails: `codeEmail(purpose, code)` and `alreadyRegisteredEmail()`.
- `auth.service.ts`: replace `startEmail`/`verifyEmail` with:
  - `signUp(email, password)`: 202 always; existing account → send `alreadyRegisteredEmail` (same send limits); otherwise upsert a `signup` code with the pending hash and email the code.
  - `confirmSignUp(email, code)`: same attempt rules as plan 10 (`INVALID_CODE`, `429 CODE_ATTEMPTS`), atomic claim, creates the user via `users.findOrCreateByIdentity({ provider: 'email', … })` with `passwordHash`, returns a session. If the account appeared meanwhile, answer `INVALID_CODE`.
  - `signIn(email, password)`: review address/password first; failure limit → `429 TOO_MANY_ATTEMPTS`; wrong or unknown → `401 INVALID_CREDENTIALS` (and record a failure); account without a password (plan 10) → same `401`; disabled account → `ACCOUNT_DISABLED`; success clears failures and returns a session.
  - `forgotPassword(email)`: 202 always; existing email account → `reset` code; otherwise nothing.
  - `resetPassword(email, code, password)`: code rules as above; sets `passwordHash`, revokes all refresh sessions for the user, clears failures, returns a session.
- `errors.ts`: `INVALID_CREDENTIALS`, `TOO_MANY_ATTEMPTS`, `WEAK_PASSWORD` (400, outside 10–128).
- Routes (all before `/auth/:provider`, auth limiter; `verifyLimiter` on confirm, sign-in and reset): `POST /auth/email/signup {email,password}` → 202; `POST /auth/email/signup/confirm {email,code}` → session; `POST /auth/email/signin {email,password}` → session; `POST /auth/email/forgot {email}` → 202; `POST /auth/email/reset {email,code,password}` → session. Zod: email as plan 10; `password: z.string().min(10).max(128)` (not trimmed); code `/^\d{6}$/`. Remove `/auth/email/start` and `/auth/email/verify`.
- Config: `REVIEW_PASSWORD` replaces `REVIEW_CODE` (set with `REVIEW_EMAIL` or not at all; min 10). Update `render.yaml`, `.env.example`.
- Never log emails, passwords, hashes or codes. OpenAPI paths and `docs/openapi.json`; `docs/decisions.md` › "Email sign-in" rewritten as "Email and password accounts" (replaces the code-only text).
- Tests: unit (password length, hash/check, dummy-hash path); integration (sign-up → code → session; sign-up for an existing address sends the "already registered" email and creates nothing; sign-in right/wrong/unknown all give the same error; 10 failures → 429; plan 10 code-only account can reset and then sign in; reset ends old sessions; review account; deletion after a fresh sign-in; nothing sensitive in logs).
- Done: `npm run check` and the integration tests pass.

### 2. blinger: contract, mock and toasts
- `src/api/types.ts` and `blinger-api.ts`: `auth.signUp(email, password)`, `auth.confirmSignUp(email, code)`, `auth.signIn(email, password)`, `auth.forgotPassword(email)`, `auth.resetPassword(email, code, password)`; remove `startEmail`/`verifyEmail`. `PASSWORD_MIN`/`PASSWORD_MAX` constants. HTTP client methods (no bearer token; `email` kept on the session as in plan 10).
- Mock: in-memory email accounts keyed by normalised address with the password (fixtures only, never persisted); code `MOCK_EMAIL_CODE` 123456; same errors and the same no-enumeration answers.
- `npx expo install react-native-toast-message`. `src/lib/toast/` : `showToast({ type: 'success' | 'error' | 'info', title, message? })` and a `toastConfig` with three layouts in Blinger tokens (surface card, icon from lucide, `AppText`); `<Toast config={toastConfig} topOffset={safe-area top} />` once in `src/app/_layout.tsx` after the Stack. Announce with `AccessibilityInfo.announceForAccessibility`. Contrast rows for any new text/fill pairing.
- `src/features/auth/password-rules.ts` (`passwordError`, length only) and `auth-errors.ts` (plain messages for each code) with tests.
- Done: typecheck, lint, tests pass; the old email screen still builds until step 3 replaces it.

### 3. blinger: Sign up, Sign in and Forgot password screens
- `src/components/ui/password-field.tsx`: `TextField` plus a show/hide button (Eye/EyeOff, 44 pt target, "Show password" / "Hide password" label), `secureTextEntry`, `textContentType="password"`/`"newPassword"`, `autoComplete="current-password"`/`"new-password"`, no autocapitalise or autocorrect.
- `auth/sign-up` (`src/features/auth/sign-up-screen.tsx`): email + password (rules shown under the field) → "Create account" → code phase on the same screen (reuse `EmailCodeField`, resend after 30 s) → session; the guards then open onboarding. Links to Sign in, Terms and Privacy.
- `auth/sign-in`: email + password → "Sign in"; "Forgot password?" link; "New to Blinger? Create an account".
- `auth/forgot`: email → code + new password on one screen → "Update password" → session (toast "Password updated").
- The address stays in component state only, never in route params. Mock builds show the 123456 hint on code phases.
- Welcome: "Create an account" (primary when Apple/Google aren't available) and "Sign in with email" replace "Continue with email"; Apple and Google unchanged; demo button rule unchanged.
- Root layout `!signedIn` guard: `auth/sign-up`, `auth/sign-in`, `auth/forgot`; remove `auth/email` and its screen.
- Delete account (email members): a password field instead of the code; a fresh `signIn` before `DELETE /users/me`.
- Toasts for: account created, wrong email or password, too many attempts, password updated, network errors. Field-level errors stay inline as well (toasts are not the only cue).
- Done: typecheck, lint, tests pass; the flows work in a mock build.

### 4. blinger: photos as the last onboarding step
- `OnboardingStep`'s count becomes 9; the photos screen (`src/features/photos/photos-step-screen.tsx`) shows "Step 9 of 9" and the title "Add your photos", with camera, library and "Skip for now" (equal weight). Keep the existing flow (`queuePhotoStep` → tabs layout opens `profile/photos` once), and check it fires on the first tabs render after onboarding on Android; if it doesn't, open `profile/photos` directly from `use-finish-onboarding.ts` after the profile query updates.
- Copy: "Photos help people recognise you. You can add up to 6 now or later in Edit profile."
- Done: on the phone, finishing onboarding lands on "Add your photos", a camera photo and a library photo upload, and "Continue" opens Discover.

### 5. Close-out
- Privacy screen: email and password section (password stored only as a one-way hash; codes for confirmation and reset).
- `docs/release-urls.md`: reviewer account now email + password (`REVIEW_EMAIL`, `REVIEW_PASSWORD`); Render variables to change (`REVIEW_CODE` → `REVIEW_PASSWORD`).
- AGENTS.md updates below; plan `## Result`; index row.

## Verification
- **api-blinger:** `npm run check`; `npm run test:integration -- --maxWorkers=1 --no-file-parallelism`.
- **blinger:** `npm run typecheck`, `npm run lint`, `npm test -- --runInBand`, `npm run doctor`.
- **On the phone (Android, local API with `MAIL_TRANSPORT=log`, or Gmail set):**
  1. Create an account: email + a 9-character password is refused inline; 10+ works; the code arrives (or is in the log); entering it opens onboarding.
  2. Sign-up again with the same address: "Check your email"; the email says you already have an account.
  3. Sign out, sign in with the wrong password (toast "Wrong email or password"), then the right one.
  4. Forgot password → code → new password → signed in; the old password no longer works.
  5. Show/hide toggle works and is read by TalkBack.
  6. Finish onboarding → "Step 9 of 9 · Add your photos" → take a photo, choose one from the library → both appear → Continue → Discover; the photo shows on your card in Edit profile.
  7. Delete account asks for the password and works.
- **End to end:** a new email account goes sign-up → code → onboarding (9 steps including photos) → Discover → sign out → sign in → Delete account, with toasts at each result and no email, password or code in the server logs.

## AGENTS.md updates
- **Auth:** replace the email-code text with email + password (bcryptjs, 10–128 characters, sign-up confirmed with a code, reset by code, no enumeration, wrong-password limit, `REVIEW_EMAIL` + `REVIEW_PASSWORD`, password re-entry for deletion).
- **Navigation:** `auth/sign-up`, `auth/sign-in`, `auth/forgot` replace `auth/email`; photos as onboarding step 9.
- **Design system:** toasts through `showToast` (`src/lib/toast/`) for form results; `showBanner` for matches and app events.
- **Photos:** the "Add photos" step is presented as the last onboarding step.

## Result
Built 2026-12-05. Status stays **approved** until the on-phone checks are done (the phone disconnected from Argent during the build, so no device run happened yet).

- **api-blinger:** bcryptjs 3.0.3; `users.passwordHash` (`select: false`, removed on deletion); purpose-bound codes (`email_codes.purpose`, `pendingPasswordHash`); `email_failures` (15-minute TTL). Routes `POST /auth/email/signup` (always 202; "already registered" email for existing addresses), `/signup/confirm`, `/signin` (`INVALID_CREDENTIALS`, dummy-hash timing, `TOO_MANY_ATTEMPTS` after 10 in 15 minutes, 30 per IP), `/forgot` (always 202), `/reset` (revokes every refresh session). Old `/start` and `/verify` removed. `REVIEW_PASSWORD` replaces `REVIEW_CODE` (env, config, `render.yaml`, `.env.example`). OpenAPI regenerated; `docs/decisions.md` "Email and password accounts".
- **blinger:** `BlingerApi.auth` `signUp`/`confirmSignUp`/`signInWithPassword`/`forgotPassword`/`resetPassword` (HTTP + in-memory mock accounts, code 123456); `PASSWORD_MIN`/`PASSWORD_MAX`; `passwordError` and new error messages; `react-native-toast-message` with Blinger layouts (`src/lib/toast/`, announced to screen readers) mounted in the root layout; `PasswordField`; screens `auth/sign-up` (code on the same screen), `auth/sign-in`, `auth/forgot` (code + new password); `auth/email` removed; Welcome "Create an account" / "Sign in with email"; Delete account asks email members for their password; photos screen presented as "Step 9 of 9 · Optional · Add your photos" (`ONBOARDING_STEPS = 9`); privacy screen, `docs/release-urls.md` and AGENTS.md updated.
- **Checks run:** api-blinger `npx tsc --noEmit` ✅, `npm run check` ✅ (113 unit tests, lint, build), integration ✅ (95 tests incl. 10 email-account tests). blinger typecheck ✅, lint ✅, jest ✅ (161 tests, 26 suites), doctor ✅ 20/20.
- **Phone fix (found on the device):** after sign-up the app looped on "The action 'ROUTE_NAMES_CHANGED' … was not handled by any navigator" (every ~300 ms, frozen on the loading screen). The root layout replaced the navigator with the loading screen and remounted it later; the remounted navigator had stale state. `src/app/_layout.tsx` now keeps the Stack mounted with the loading/error screens as covers, keeps the auth guard open while the profile loads or fails, and moves the toast host outside the screens; `src/app/index.tsx` renders nothing while the profile loads. On the phone: cold start with a saved session → onboarding with no errors; sign-up → code 123456 → onboarding step 1 with the "Account created" toast, no errors logged. jest 161 ✅, typecheck ✅, lint ✅.
- **Not yet checked:** finishing onboarding → photos step on the phone; sign-in, forgot password and delete account on the phone; toasts' look and position on Android; Gmail delivery from Render; whether the photos step opens on Android after onboarding (it uses the existing `usePhotoStepPrompt`).
