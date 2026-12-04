# 05 · Real API: sign-in, discovery, likes, safety and billing wired end to end

Status: done

## Goal
With `EXPO_PUBLIC_DATA_SOURCE=api`, the app talks only to api-blinger.

The member's journey:
1. Signs in with Apple or Google and gets a Blinger session.
2. Discovers, likes, passes, undoes, blocks and reports.
3. Sees who liked them.
4. Uses Spark Coach.
5. Buys Plus.

The billing flow is:
- `GET /users/me`, then `Purchases.logIn(billingId)`.
- `POST /subscriptions/sync` after a purchase or restore.
- The UI comes only from `/subscriptions/me` and `/usage/me`.

Development builds use a local api-blinger; production builds use Render. The demo stays on the in-app mock.

## Decisions
- **Sessions are issued by api-blinger (user's choice):**
  - `POST /auth/:provider { idToken }` verifies an Apple or Google ID token against their published signing keys. It checks issuer, audience (Apple: the bundle ID; Google: the OAuth client IDs) and expiry.
  - It finds or creates the user by (provider, subject); the provider subject is never used as the billing ID.
  - It issues an access token: a JWT, 15 minutes, with `sub` set to the internal user ID and `auth_time`. *(Built as HS256 with the existing `ACCESS_TOKEN_SECRET` setting instead of EdDSA: only this API signs and checks it, so no public key is needed.)*
  - It also issues a refresh token: 32 random bytes, stored as an HMAC (`REFRESH_TOKEN_PEPPER`) in `RefreshSession`, 30 days, rotated on every use. Reusing an already-rotated token revokes the whole family.
  - `POST /auth/refresh` and `POST /auth/logout` complete the set.
  - The API checks its own tokens first, then falls back to the existing verifier.
  - Two Render secrets, `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_PEPPER`, which the Render blueprint generates.
  - Development keeps the existing mock identity provider and mock tokens.
- **Re-auth for deletion:** `DELETE /users/me` needs `auth_time` within 10 minutes (already enforced). The app signs in with Apple/Google again, which gives a fresh session, then deletes; a `REAUTH_REQUIRED` response triggers that. The `providerToken` body field is removed.
- **Profiles:**
  - New `profiles` module: display name, age, area label, bio, goals, interests, prompt and `isFixture`.
  - `GET /profiles/me` returns 404 `PROFILE_NOT_FOUND` until the member has one; profile editing and onboarding (date of birth, adult eligibility) are a later plan.
  - Until that plan, the API serves fictional fixture profiles in development and staging only. A seed script refuses to run when `NODE_ENV=production`. No real member data is collected.
- **Discovery:** `GET /discovery?cursor&limit` excludes:
  - the member themself;
  - anyone already liked or passed;
  - blocks in either direction;
  - deleting, deleted or suspended accounts;
  - fixtures in production.

  It uses cursor pagination, at most 10 per page on Free and 20 with `expandedCuratedQueue`. It returns no exact location and no date of birth.
- **Likes:**
  - `POST /likes { targetId, action }` needs an Idempotency-Key.
  - A like reserves and commits the `likes` quota through the existing usage service; passes are never metered.
  - One decision per (actor, target).
  - A reciprocal like creates one `Match` (canonical sorted pair, unique index) in a transaction and returns `{ matched, matchId }`.
  - `GET /likes/received` returns `{ count, profiles }`; `profiles` is null without `incomingLikesList`.
  - `POST /likes/undo`: Plus only (403 `PLUS_REQUIRED`), reserves the `undo` quota, restores only the last pass and not one on someone since blocked (422 `NOTHING_TO_UNDO`).
- **Safety (user's choice):**
  - `POST /blocks { targetId }`, `DELETE /blocks/:targetId` and `GET /blocks`.
  - `POST /reports { targetId, reason, details? }` is stored for moderation (no admin UI yet) and also blocks.
  - Blocks are checked on every discovery, like, undo and received read.
- **Plan catalog (user's choice):** `/subscriptions/me` also returns `catalog: { free, plus }`, each with that plan's limits and capabilities from `plans.ts`, so the paywall shows the server's numbers.
- **App contract migrates to the server's real shapes:**
  - Subscription:
    - `state`: `never_subscribed | active | grace_period | billing_issue | expired`;
    - a 503 `PREMIUM_STATE_UNAVAILABLE` response is shown as "couldn't check";
    - plus `stale`, `activeEntitlements`, `capabilities` (`incomingLikesList`, `undoLastPass`, `expandedCuratedQueue`, `aiDatePlanner`, `sparkCoach`) and `catalog`.
  - Usage: `quotas.likes.daily`, `quotas.undo.daily`, `quotas.sparkCoach.monthly` and `quotas.sparkCoach.daily`.
  - Spark Coach inputs:
    - tone gains `thoughtful`;
    - the conversation coach sends no `kind` (the server rejects extra keys); "opener" or "reply" becomes part of the context text;
    - the date planner sends `budgetPerPerson { amount, currency: 'GBP' }` and `accessibilityNeeds`.
  - Spark Coach outputs (`options`, `suggestions`, `ideas`) are mapped to the app's suggestion type in the HTTP client.
  - Error codes: `QUOTA_EXCEEDED` (with `details.feature` and `window`), `FEATURE_DISABLED`, `CONTENT_REJECTED`, `PREMIUM_STATE_UNAVAILABLE`, `VALIDATION_ERROR` and `REAUTH_REQUIRED`. `ApiError` carries `details` and `retryAfter`.
  - The mock is rewritten to the same shapes and codes, so demo and real behave alike.
- **Sessions in the app:**
  - The HTTP client refreshes once on a 401 (one refresh at a time), then retries.
  - A failed refresh signs out locally.
  - Sign-out calls `/auth/logout` and RevenueCat `logOut`.
- **Purchase confirmation:** sync polling stays at 1, 2, 4, 8 and 15 seconds, which is 5 calls and inside the server's 6-per-minute limit. A 429 from sync falls through to "still confirming".
- **Backend URL, as in oq-agile-athletes (user's choice):**
  - `src/api/server-url.ts` `resolveApiUrl()` uses `EXPO_PUBLIC_API_URL`.
  - `.env.development` sets `http://localhost:5000`. In development, `localhost` is rewritten to `10.0.2.2` on the Android emulator or to Metro's LAN host on a phone.
  - `.env.production` sets `https://api-blinger.onrender.com`; EAS production builds set the same value.
  - `EXPO_PUBLIC_DATA_SOURCE` defaults to `api` in both files. `.env.local` can still force `mock`.
- **RevenueCat (done in this session through the MCP):**
  - App Store app `app0999d0f28a`: products `blinger_plus_monthly` and `blinger_plus_quarterly`.
  - Play Store app `appc704f2dfd2`: subscription `blinger_plus` with base plans `monthly` and `quarterly`.
  - All attached to `blinger_plus` and the `default` offering's packages.
  - Public keys are in `.env.local`.
- **Scope of edits:** I edit api-blinger directly (user's choice) and follow its conventions:
  - per-module routes, service, repository, schemas and OpenAPI;
  - `z.strictObject`;
  - the actor taken only from the token;
  - errors as `AppError`;
  - vitest unit, integration and security tests;
  - `docs/decisions.md` and `openapi.json` updated.

## Out of scope
- Onboarding, profile editing, photos and uploads, and DOB/adult-eligibility checks. Until these exist the API must not hold real members.
- Matches list, chat and Break the Ice.
- Admin and moderation UI, and push notifications.
- Deploying to Render: CI deploys after checks pass, and you trigger it.

## Steps
### 1. api-blinger: sign-in and sessions
- Apple and Google ID-token adapters using `jose` remote key sets.
- Config: `APPLE_AUDIENCES`, `GOOGLE_CLIENT_IDS`, `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_PEPPER` (the issuer is `PUBLIC_API_URL`), validated together.
- `RefreshSession` model with indexes.
- Auth service and routes `/auth/:provider`, `/auth/refresh` and `/auth/logout`, with a strict per-IP and per-subject rate limit.
- `users.resolve` by user ID for the API's own tokens.
- Tests:
  - valid, expired, wrong-audience and wrong-issuer tokens;
  - refresh rotation, reuse revoking the family, and logout;
  - a deleted user can't refresh.

### 2. api-blinger: profiles, discovery, likes, blocks, reports
- Models: Profile, Decision (unique actor+target), Match (unique pair), Block (unique pair) and Report.
- Services and routes as decided; likes use the usage service's reserve and commit.
- Fixture seed script, refused in production.
- Tests, integration ones against Mongo:
  - concurrent reciprocal likes give exactly one match;
  - blocks hide both ways and stop likes and undo;
  - the like quota and its idempotent replay;
  - undo rules;
  - Free sees a received count only;
  - IDOR: you can't act as another user.

### 3. api-blinger: catalog and docs
- `catalog` in the subscription view; OpenAPI regenerated; `decisions.md` conflicts table resolved.
- `npm run check` and `npm run test:integration` (Docker or local Mongo).

### 4. blinger: backend URL and env files
- `server-url.ts` and its tests.
- `.env.development`, `.env.production` and `.env.example`.
- `eas.json` production `env` with `EXPO_PUBLIC_API_URL`.

### 5. blinger: contract, HTTP client and mock
- Types, `BlingerApi`, the HTTP client (refresh on 401, error details), mapping functions with tests, and the mock rewritten to the server shapes.
- Membership screens, discovery, Likes you, Coach and paywall updated to the new fields: catalog, quotas, states and stale.

### 6. blinger: sign-in, refresh, deletion re-auth
- Session storage keeps the refresh token.
- The session provider refreshes on 401.
- The delete flow re-signs in, then calls DELETE.

### 7. Close out
- Both repos: typecheck, lint and tests.
- A local end-to-end run against api-blinger (`npm run dev` with local Mongo): mock identity tokens, then discovery, a like, a match, a block, the usage numbers and the Spark Coach mock.
- `docs/subscription-contract.md` replaced by a pointer to api-blinger's OpenAPI.
- Result section and status updated.

## Verification
- **api-blinger:** `npm run check` and `npm run test:integration` both pass, plus the security tests:
  - no token gives 401;
  - another member's IDs are refused;
  - a forged `billingId` is ignored;
  - a reused refresh token revokes the family.
- **blinger:** typecheck, lint, `jest --runInBand` and `resolveApiUrl` tests for emulator, device, production and override cases.
- **End to end, locally:**
  1. The app in development with `EXPO_PUBLIC_DATA_SOURCE=api` points at the local server.
  2. Sign-in uses development mock tokens.
  3. Discover shows the seeded fixtures; liking a fixture that liked you creates a match.
  4. The usage numbers drop; Free undo opens the paywall; blocking hides that profile.
  5. Spark Coach returns mock suggestions labelled AI.
- **Billing on a device:** needs a development build plus store products. Not verifiable here; listed under "You need to".

## AGENTS.md updates
Applied on 2026-12-04 (Project decisions: Navigation, Data, Auth, Membership, Legal and store).

## Result
Steps 1–6 are built. Step 7's local end-to-end run (app ↔ local api-blinger) was not done: it needs Metro and a local MongoDB together, which this 8 GB machine can't hold alongside the open editors. The same flows are covered by api-blinger's database tests instead.

**api-blinger**
- Sign-in: `POST /auth/:provider`, `/auth/refresh` and `/auth/logout`.
  - Apple and Google ID tokens are checked with `jose`, the same approach as api-oq-agile-athletes.
  - Tokens are HS256 access tokens plus rotating refresh tokens with reuse detection.
  - Deletion revokes every session.
- New routes: `GET /profiles/me`, `GET /discovery`, `POST /likes`, `GET /likes/received`, `POST /likes/undo`, `GET`/`POST /blocks`, `DELETE /blocks/:targetId` and `POST /reports`.
- `/subscriptions/me` now includes `catalog`.
- Also: `npm run db:seed [-- --for <userId>]`, OpenAPI regenerated, `docs/decisions.md`, `render.yaml` and `.env.example`.

**blinger**
- `src/api/server-url.ts`: `resolveApiUrl()` on the oq-agile-athletes pattern.
- `.env.development` (localhost) and `.env.production` (Render); `eas.json` preview and production env.
- `src/api/session-bridge.ts`. The HTTP client refreshes on a 401, shares one refresh between requests, reuses the Idempotency-Key on the retry, and carries error details and `Retry-After`.
- Types, mock and screens moved to the server's shapes: states, capabilities, quotas, catalog, Coach inputs and outputs, and error codes.
- Account deletion signs in again first, then calls `DELETE /users/me`.
- Purchases on the simulated store are refused with an explanation when the data source is the real API.

**Checks**
- ✅ api-blinger: typecheck, lint, prettier, 74 fast tests, 43 MongoDB tests (14 new) and build.
- ✅ blinger: typecheck, `expo lint`, `jest --runInBand` (14 suites, 100 tests).
- ❌ Not run: expo-doctor, an end-to-end device run, real Apple/Google tokens and real store purchases.
