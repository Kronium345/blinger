# 03 · RevenueCat, Blinger Plus and Spark Coach

Status: done

## Goal
A member can see Blinger Plus on an honest Copper & Cream paywall that shows the store's real localized prices, then buy, restore, manage or skip it. Premium perks (more daily likes, Likes you, Undo pass, a bigger Spark Coach allowance) unlock only when api-blinger says so. Spark Coach, a fourth tab, offers Profile Studio, Conversation Coach and Date Studio with editable, clearly labelled AI suggestions inside a shared monthly allowance. Until api-blinger ships these routes, everything runs on mocks that follow the backend spec's rules.

## Decisions
- **Sources:** the owner's brief, the backend spec (`BACKEND_BLINGER_AGENTS.md` §4, §9–11) and api-blinger's code (Phase 1: `/api/v1`, `{ data }` envelope, `PLUS_ENTITLEMENT_ID = 'blinger_plus'`, billing ID is an opaque UUID separate from the user ID).
- **RevenueCat dashboard (owner chose):** a new **Blinger** project on RevenueCat's free Test Store. It has entitlement `blinger_plus` and offering `default` (current) with packages `$rc_monthly` → `blinger_plus_monthly` (P1M, £7.99) and `$rc_three_month` → `blinger_plus_quarterly` (P3M, £19.99). App Store and Play apps get added once those store listings exist. No webhook until api-blinger is deployed. No purchases-ui and no RevenueCat paywall.
- **Paywall (owner chose):** a custom screen in code. Every price, period and total comes from the store via `getOfferings()`. The only computed figure is a factual per-month equivalent, using the SDK's own `pricePerMonthString`. No strike-throughs, "% off" badges, timers or outcome promises.
- **Spark Coach (owner chose):** a fourth tab, `Coach`, between Matches and Profile. Date Reflection appears as a disabled "Later" card.
- **Scope (owner chose):** daily like allowance, Undo last pass and Likes you are built; Spark Coach returns mock suggestions with a real allowance counter. Expanded curated discovery, enhanced Common Ground and AI date planning exist only as capability flags plus paywall copy, except that Date Studio's AI ideas count against the shared allowance like the other tools.
- **Likes you for Free:** an honest count of received likes plus a Plus link. No blurred fake cards (backend spec: "no deception").
- **Limits come from the server**, never the client. Mock values follow the spec:
  - Free: 25 likes a day and 3 Coach requests a month.
  - Plus: 75 likes a day, 5 undos a day, and 40 Coach requests a month with at most 8 a day.
  - Passes are unlimited. Days and months follow UTC, and upgrading keeps the month's usage.
- **Authority:**
  - The UI unlocks Plus only from `GET /subscriptions/me` capabilities.
  - The SDK's `CustomerInfo` is used only to trigger `POST /subscriptions/sync` and the processing state, never to grant access.
  - Every premium mock route re-checks the plan, just as the server will.
- **Identity:**
  - Read `billingId` from `GET /users/me` after sign-in.
  - Call `Purchases.logIn(billingId)` before offerings load or a purchase starts.
  - Call `Purchases.logOut()` on sign-out, then clear the query cache.
  - Include `userId` in the subscription, usage and AI query keys so data can't leak between accounts.
  - Demo sessions always use the mock billing and the mock server.
- **API contract migration:** `createHttpApi` moves to `/api/v1`, unwraps `{ data }`, and adopts the backend's route names (`/likes { targetId, action }`, `/profiles/me`, `/auth/logout`, `/blocks`). This resolves the open conflicts in api-blinger's `docs/decisions.md`. Mock rules stay identical.
- **Billing client port** in `src/lib/billing/`: `revenuecat` (native dev builds) and `mock` (Expo Go, web, demo sessions, tests), picked by `EXPO_PUBLIC_BILLING_SOURCE` (`mock` default).
  - The mock simulates these outcomes: success, cancelled, failed, pending (Ask to Buy / Play pending), already owned, and billing issue.
  - The keys are `EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `_ANDROID_KEY` and `_TEST_KEY`. All are public SDK keys; no secret key ever goes in the app.
- **After a purchase or restore:**
  1. The app calls `POST /subscriptions/sync`.
  2. It polls `/subscriptions/me` at 1, 2, 4 and 8 s, for up to about 30 s, while showing a "Confirming your membership…" state.
  3. If the plan still isn't confirmed, it says the purchase was received and Plus unlocks once confirmed, with a Retry button.
- **Error states:** each SDK error gets a plain message.
  - Cancelled: say nothing.
  - Pending: explain that a parent or the store must approve it.
  - Already owned: offer Restore.
  - Network or store problems: offer Retry.
  - Product unavailable: show the error state.
- **Billing issues and cancellations:** a server state of `billing_issue` or `grace` shows a Profile banner linking to manage the subscription in the store. If the plan was cancelled but hasn't expired, the app shows "Plus until {date}, won't renew".
- **Manage subscription:** opens `CustomerInfo.managementURL`, or the App Store / Google Play subscriptions page if that is missing.
- **Terms and privacy links** come from `EXPO_PUBLIC_TERMS_URL` and `_PRIVACY_URL`. If those are unset, the links open an in-app screen labelled "Draft: not yet published". Real documents are the owner's job.
- **Spark Coach output:**
  - Every output is editable, labelled "AI suggestion" ("Demo suggestion" in the mock), and has Copy (`expo-clipboard`) and Discard.
  - Nothing is ever sent automatically, and no outputs describe fictional members.
  - Inputs are capped at 1,000 characters.
  - Date Studio asks only for a coarse area, budget, interests and optional accessibility needs, and its budgets are marked as estimates.
- **New packages:** `react-native-purchases` (12.x, peer RN ≥ 0.88) and `expo-clipboard`, both through `npx expo install`. Both are free, and the dashboard work stays on the Test Store. No production purchases.
- **AGENTS.md** is not modified (brief). Proposed additions are listed under AGENTS.md updates.

## Out of scope
- Building the server routes: api-blinger gets `docs/subscription-contract.md` from this repo to implement.
- Webhooks, App Store Connect and Play Console products, a real AI provider, messaging and date plans between matches, and the Date Reflection feature.
- Annual plans, trials, consumables and RevenueCat paywalls.
- Analytics events.

## Steps
### 1. RevenueCat dashboard (MCP, Test Store only)
1. Create the project **Blinger** and read its Test Store app.
2. Create entitlement `blinger_plus`.
3. Create Test Store products `blinger_plus_monthly` (P1M, GBP 7.99) and `blinger_plus_quarterly` (P3M, GBP 19.99) and attach both to the entitlement.
4. Create offering `default` (current) with packages `$rc_monthly` and `$rc_three_month`.
5. Read the Test Store public key (`test_…`) and put it in `.env.local` only (git-ignored). `.env.example` documents the variable names.

Done when the MCP reads back the entitlement, offering and packages correctly.

### 2. Contract and mock server
- Migrate `src/api/http/http-api.ts` to `/api/v1` with envelope unwrapping, and rename `decision` to `action`.
- Extend `BlingerApi` with: `users.me` (returns `billingId`), `subscriptions.get` and `sync`, `usage.get`, `likes.received` and `undo`, and `ai.profileCoach`, `conversationCoach` and `datePlanner`. Each method's comment names its REST route.
- Types:
  - `Subscription`: plan, state (`none | active | cancelled | grace | billing_issue | expired | unknown`), `expiresAt`, `willRenew`, `lastVerifiedAt`, `capabilities`.
  - `Usage`: `likes`, `undo` and `ai` meters, each with limit, used, remaining and `resetAt`.
  - Coach request and response shapes.
- The mock server keeps a per-session plan and usage store with an injectable clock and the UTC reset rules above. It returns 429 `LIKE_LIMIT` / `AI_QUOTA` and 403 `PLUS_REQUIRED`. It has a test-only `grantPlus` / `setBillingState` used by the mock billing, with a configurable confirmation delay.
- Write `docs/subscription-contract.md` for api-blinger.
- Unit tests cover:
  - limits, UTC reset, and Undo only after an eligible pass;
  - downgrade keeping usage while blocking new premium actions;
  - Likes you counts;
  - quota sharing across tools.

### 3. Billing client
- `src/lib/billing/`: the port (`configure`, `logIn`, `logOut`, `getPlans`, `purchase`, `restore`, `managementUrl`, `onCustomerInfo`), a pure `toPlan()` mapping from a RevenueCat package (price string, period label, upfront total, per-month string, renewal sentence), and `billingErrorFor()` error mapping.
- RevenueCat adapter: lazy `require`, configured once, debug logs only in `__DEV__`. Mock adapter with scenarios.
- Tests cover the mapping and error mapping with fixture packages in GBP and one other currency.

### 4. Membership state
- `useMembership()` (TanStack Query) returns subscription, usage, `isPlus` (server only), `refresh` and the purchase/restore actions with the processing state machine (`idle → purchasing → confirming → done | pending | timeout | error`).
- The billing identity follows the session: `logIn` on sign-in and on account switch, `logOut` on sign-out.
- Tests cover the state machine and account switching: no cached Plus data for the next user.

### 5. Paywall and manage
- `src/app/paywall.tsx` is a full-screen modal. It contains:
  - the espresso hero with `BlingerLogo` and "Blinger Plus";
  - the benefit list, with limits taken from the server capabilities;
  - two plan cards in a radio group with localized price, period, upfront total and per-month equivalent;
  - the Continue button;
  - the renewal and cancellation terms;
  - Restore, Manage, Terms and Privacy;
  - "Continue with Blinger Free".
- Loading, empty-offerings and error states.
- Contrast rows are added for any new text/fill pairings. The paywall is screen-reader complete, plan cards are at least 48 dp, and the screen respects reduced motion.
- Profile gets a Membership card: status, renews or ends on {date}, Manage, Restore, the billing-issue banner, and "See Blinger Plus".

### 6. Plus perks in discovery and matches
- **Daily likes:** the remaining count is shown subtly. At zero, Like is disabled with the message "You've used today's 25 likes. More at 00:00 UTC". Passes are unaffected.
- **Undo:** Plus members get an Undo button after a pass, which restores the card through `likes.undo`. Free members see it lead to the paywall.
- **Likes you:** a section in Matches. Plus members see the list; Free members see the honest count and a link to Plus.

### 7. Spark Coach tab
- Add `(tabs)/coach` to both the native and web tab layouts.
- The allowance card reads "{remaining} of {limit} left this month · resets {date} (UTC)", plus Plus's daily cap.
- Routes:
  - Profile Studio: bio and interests plus tone, giving 2–3 options with a note on what changed.
  - Conversation Coach: your own context and the shared interests, giving editable openers or replies.
  - Date Studio: area, budget and interests, giving idea cards whose costs are marked as estimates.
- Each output is labelled, editable, and has Copy and Discard. At zero, the tool explains the reset date and links to Plus without blocking free features.
- The Date Reflection card says "Later".
- Mock outputs come from deterministic templates grounded in the input.

### 8. Close out
Docs (README env vars, `.env.example`, `assets/ATTRIBUTIONS.md` if any assets are added), then the Verification below.

## Verification
- `npm run typecheck`, `npm run lint`, `npm test`, `npm run doctor`, and `npx expo export --platform android --max-workers 1`.
- Mock flows (web preview and Expo Go):
  1. Free member uses up their 25 likes.
  2. Free member opens Likes you and sees the count only.
  3. Undo leads to the paywall.
  4. Purchase monthly, see "Confirming…", then Plus unlocks.
  5. Undo works.
  6. Coach allowance rises from 3 to 40 with this month's usage kept.
  7. Cancel the plan and see "won't renew".
  8. Billing issue shows the banner.
  9. Expire the plan: Plus features lock while matches and safety tools stay.
  10. Pending, failed and cancelled purchases.
  11. Restore.
  12. Sign out, then sign in as another demo account: no Plus data carries over.
- **Development build** (`npx expo run:android` on an emulator via Argent, local, no cloud build) with the RevenueCat Test Store key:
  - offerings load with the configured prices;
  - a Test Store purchase succeeds;
  - restore works;
  - `logIn` / `logOut` switch customers in the RevenueCat dashboard.
  - If the machine can't build on 8 GB, that is reported as not verified.
- App Store and Play sandbox testing needs the owner's store setup and is listed under "You need to".

## AGENTS.md updates
None in this change (the brief forbids editing AGENTS.md). Proposed for later: a "Membership" project decision covering the billing port, server-only authority, identity rules and paywall honesty rules, and the 4-tab navigation.

## Result
Built steps 1–7; step 8 checks below. All work uses the mock server and simulated store by default.
- **Checks run:** typecheck ✅, lint ✅, `jest --runInBand` 12 suites / 83 tests ✅, expo-doctor 18/20 (the other 2 crashed inside `npm explain` from low memory; no project issue reported).
- **Not verified (memory):** `expo export --platform android --max-workers 1`, the Metro web preview (`expo start` crashed with "Zone Allocation failed - process out of memory"), and a local development build with the RevenueCat Test Store. Mock flows 1–12 are covered by unit tests but were not clicked through.
- **Contract:** `docs/subscription-contract.md`.
- **Note:** the `doctor` script calls `expo-doctor`, which isn't installed locally; `npx expo-doctor` works.
