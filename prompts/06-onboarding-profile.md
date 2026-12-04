# 06 · Onboarding, your profile, consent and optional self-identification

Status: done

## Goal
After a first sign-in, a member goes through a short onboarding:
1. Agrees to the terms and community guidelines.
2. Enters their date of birth. Under-18s are refused.
3. Picks a display name and an area, either from the device's location (reduced to the nearest listed city) or chosen by hand.
4. Picks at least one goal and 3–10 interests, which can include up to 3 custom tags.
5. Can add a bio and a prompt.
6. Can choose to self-identify (Black, redhead, both), with explicit consent.

Their profile then appears in Discover. They can edit it later from Profile, and can see and withdraw their self-identification and its consent at any time. Until onboarding is complete, the app shows only onboarding and the API refuses discovery and likes.

## Decisions
- **Required to appear in Discover (user's choice):** display name, date of birth (18+), area, at least 1 goal and at least 3 interests. Bio and the prompt are optional.
- **Date of birth and age:**
  - DOB is stored on the profile as `birthDate` with `select: false`. It is never returned to other members; they see only the age, calculated when the profile is read, so it never goes stale.
  - DOB is entered as three numeric fields (day, month, year). That avoids a date-picker dependency and works with screen readers and dynamic type.
  - DOB is locked after onboarding: a change goes through support. This stops people adjusting their age to game it. The member sees their DOB on Profile → Edit with that explanation.
  - **Under 18:**
    - the API returns 403 `UNDERAGE`;
    - it sets `adultEligibility.status = 'failed'` (method `self-declared`), and later onboarding attempts are refused;
    - no profile is created;
    - the app shows a plain "Blinger is for adults 18 and over" screen with sign-out and account deletion.
  - **18 and over:** `adultEligibility` stays `unverified`, with method `self-declared`. A self-declared DOB is not proof of age; proportionate age assurance is a release gate (AGENTS.md), still open.
- **Area (user's choice: device location → nearest city):**
  - The API owns a fixed UK area list (id, label and the centre coordinates of each city or town, about 60 entries; public facts, not personal data).
  - The app asks for foreground location only, at the lowest accuracy, after an explanation screen.
  - The nearest area is worked out **on the device**. Only the `areaId` is sent; coordinates never leave the phone and are not kept.
  - Denying permission, the web, or "Choose instead" opens a searchable list, so location is never required.
  - Cards show the area label only.
  - Uses `expo-location` (`~58.0.24`, installed with `npx expo install`), with the config plugin's `locationWhenInUsePermission` set to: "Blinger uses your location once to suggest your nearest city. Your exact location isn't stored or shared." No background location.
- **Interests (user's choice: curated list plus custom):**
  - The API serves a curated list of about 60 interests in groups. Members pick 3–10 in total.
  - Up to 3 of those can be custom tags: 2–30 characters, letters, numbers, spaces, `&` and `-` only, case-folded for comparison.
  - The server rejects custom tags that match a blocklist, or that contain URLs, handles, phone-number-like strings or emoji (`INVALID_INTEREST`).
  - Custom tags appear on cards and count for Common Ground only when they match another member's tag exactly.
  - **Risk:** custom tags are unmoderated text until a moderation plan exists. The blocklist and the card's report action are the stopgap, and this is noted in `docs/decisions.md`.
- **Goals:** the existing `RELATIONSHIP_GOALS`; members pick 1–4.
- **Display name:** 2–40 characters, letters, spaces, `'` and `-`, trimmed. The same URL/handle/phone checks as custom interests. It does not have to be unique.
- **Bio** (up to 500 characters) and **prompt:** the question is picked from a server list, the answer is up to 300 characters. Both optional; the same URL/handle/phone checks.
- **Agreements:**
  - Accepting the Terms and Community Guidelines is required, recorded as an `agreement` with the document version and a timestamp. It is a contract, not consent.
  - Versions come from `GET /profiles/options`.
  - If a later version is published, the member is asked again (the API returns `AGREEMENT_REQUIRED`). That flow is built here, but there is only one version for now.
- **Optional self-identification (user's choice: include now):**
  - **Special category data** under UK GDPR (racial or ethnic origin). The legal basis is explicit consent (Article 9(2)(a)), which must be freely given and optional; nothing is gated on it.
  - **Options (multi-select):** "Black", "Redhead". Picking none (or "Skip") stores nothing; "Prefer not to say" is the same as skipping. Wording and the options must be reviewed with qualified advice and community input before launch.
  - **Shown on a separate, skippable step** after the required fields, with a plain explanation:
    - It's optional.
    - It's never shown on your profile.
    - It's never used to rank, filter or match you.
    - It's never shared or used in analytics, notifications or AI features.
    - You can change it or withdraw it at any time.
  - **Its purpose for now** is only to understand whether Blinger is reaching the communities it's for, in aggregate, at a later point. It has no product effect today. *(If that purpose isn't wanted, the step should be dropped rather than collected without a use.)*
  - **Storage:**
    - kept in its own `SelfIdentification` collection, keyed by user ID, with the `consentId`;
    - never put in `Profile` or `User`, never selected by discovery, matching, Coach or logs;
    - only the owner can read it, through `GET /me/self-identification`.
  - **Consent record:** `Consent { userId, purpose: 'self-identification', version, grantedAt, withdrawnAt }`.
  - **Withdrawal** (Profile → Privacy):
    - permanently deletes the `SelfIdentification` document straight away and sets `withdrawnAt`;
    - the consent record itself is kept as evidence of what was agreed;
    - it is deleted with the account.
  - A DPIA and legal review are required before real members use it (AGENTS.md › Release and compliance gates); this plan builds the mechanism, not the clearance.
- **Account status:**
  - `User.status` goes from `pending` to `active` when onboarding completes.
  - `GET /discovery`, `POST /likes`, `GET /likes/received`, `POST /likes/undo` and `POST /ai/*` return 409 `PROFILE_REQUIRED` while `pending`.
  - Discovery shows only `active` members' profiles, plus fixtures outside production.
  - Membership, `/users/me`, deletion, sign-out and the legal pages work in any status.
- **App routing:** a new `Stack.Protected` for signed-in members still `pending` (onboarding stack) sits between the signed-out and signed-in guards. The session provider loads `GET /profiles/me`: 404 means onboarding, 403 `UNDERAGE` means the adults-only screen. The demo (mock) session starts already onboarded; the mock supports a fresh, un-onboarded account for tests.
- **Progress:** onboarding is a stack of short screens with a progress label ("Step 2 of 5"). Answers are kept in memory only, not in AsyncStorage, because of the DOB and self-ID. Leaving the app restarts onboarding from the step after the last one saved. The server saves the required fields in one `PUT /profiles/me`, and self-ID in a separate call.
- **Fixtures:** the seed gets `birthDate` instead of `age`, plus `areaId`. Existing fixture documents are re-seeded (development only).
- **Privacy text:**
  - `/privacy` and the Support FAQ get short plain-English sections on location (used once on the device, not stored), DOB (age shown, DOB private) and self-identification (optional, explicit consent, withdrawable, not shown or used for matching).
  - The full Privacy Policy at the external URL is the user's to update with qualified advice; this plan only flags it.
- **Store declarations (the user's to update):**
  - App Store privacy labels: approximate location (used on the device only, not collected); sensitive info (self-ID, optional, linked to the user, not used for tracking).
  - Google Play Data safety: approximate location not collected; race/ethnicity collected, optional.

## Out of scope
- Photos, uploads and photo moderation (plan 08); cards keep the abstract `ProfileArt`.
- Matches list, chat and Break the Ice (plan 07).
- Discovery filters (age range, distance) and preferences.
- Moderation tools for names, bios and custom tags beyond the blocklist; admin UI.
- Age assurance beyond a self-declared DOB.
- Any use of self-identification (aggregate reporting included); this plan only stores it with consent and lets members withdraw it.
- Changing the external Privacy Policy, terms and store declarations (the user does this; listed under "You need to").

## Steps

### 1. api-blinger: profile options, profile write and account activation
In `C:\Users\danie\Desktop\api-blinger`, `src/modules/profiles/`:
- **`profile-options.ts`:**
  - `UK_AREAS` (`{ id, label, lat, lon }`, about 60 towns and cities across England, Scotland, Wales and Northern Ireland);
  - `INTEREST_GROUPS` (about 60 curated interests);
  - `PROMPT_QUESTIONS` (8–10, original wording);
  - `AGREEMENT_VERSION = '2026-12-04'`;
  - limits (interests 3–10, custom up to 3, goals 1–4, name, bio and answer lengths).
- **`text-guards.ts`:**
  - `containsContactInfo` (URLs, `@handles`, phone-number-like digit runs) and a small blocklist;
  - `normaliseInterest`.
  - Unit tests for both.
- **Profile model:**
  - add `birthDate` (Date, `select: false`), `areaId` and `customInterests` (string[]);
  - keep `areaLabel`, written from `areaId`;
  - drop the stored `age`;
  - `toProfileView` works out the age from `birthDate`, so `PROFILE_FIELDS` needs `+birthDate` only inside the service. Keep the view's shape (`age`, `areaLabel`, `interests` = curated plus custom), so the app's `DiscoveryProfile` doesn't change.
- **Routes:**
  - `GET /profiles/options` (authenticated; cached 1 hour) → `{ areas: {id,label,lat,lon}[], interestGroups, goals, promptQuestions, agreementVersion, limits }`.
  - `GET /profiles/me` → the full own profile, including `birthDate` (ISO date), `areaId`, `customInterests` and `agreementVersion` accepted. It returns:
    - 404 `PROFILE_NOT_FOUND` if there is no profile;
    - 403 `UNDERAGE` if eligibility failed.
  - `PUT /profiles/me` (Zod `strictObject`): `{ displayName, birthDate?, areaId, goals, interests, customInterests, bio?, prompt?, acceptAgreementVersion? }`. Rules:
    - When creating a profile, `birthDate` and the current `acceptAgreementVersion` are required. Under 18 → 403 `UNDERAGE` and eligibility is set to `failed`.
    - When updating, `birthDate` must be missing or unchanged, otherwise 400 `DOB_LOCKED`.
    - Validates against the options and the text guards (`INVALID_INTEREST`, `INVALID_TEXT`, `VALIDATION_FAILED`).
    - In one transaction: upsert the profile, record the agreement, set `status: 'active'` if it is `pending`.
    - Rate limit: 30 a minute per user.
- **`agreement` records:** a small `Agreement { userId, document: 'terms', version, acceptedAt }` model.
- **Gate:** a `requireActive` middleware on discovery, likes, likes/received, undo and `/ai/*` → 409 `PROFILE_REQUIRED`. Discovery's filter also joins on active users (or keeps `Profile.visible` true only for active users: set it in the same transaction and clear it on suspend or delete).
- **Error codes** go in `lib/errors.ts`: `UNDERAGE`, `DOB_LOCKED`, `PROFILE_REQUIRED`, `INVALID_INTEREST`, `INVALID_TEXT`, `AGREEMENT_REQUIRED`.
- **Seed:** `birthDate` and `areaId` for the 8 fixtures.
- **Tests:**
  - **Unit:** age calculation at birthdays, leap days and time zones (use the UK date); text guards.
  - **Integration (mongodb-memory-server):**
    - the create path (activates, records the agreement);
    - the under-18 path (failed and locked);
    - `DOB_LOCKED`;
    - blocked custom tags;
    - `PROFILE_REQUIRED` on discovery and likes before onboarding;
    - a pending user never appears in discovery;
    - a deleted user's profile and agreement are gone.
- **Done when:** OpenAPI is registered and `docs/openapi.json` is regenerated; tsc, lint, prettier and all tests pass.

### 2. api-blinger: consent and self-identification
- **Models:**
  - `Consent { _id, userId, purpose: 'self-identification', version, grantedAt, withdrawnAt? }` (indexed on `userId, purpose`);
  - `SelfIdentification { _id: userId, identities: ('black'|'redhead')[] (1–2, unique), consentId, updatedAt }`, `strict: 'throw'`. No other module imports this model; add a lint-free comment and a test that checks discovery, matching and AI queries never touch it.
- **Routes:**
  - `GET /me/consents` → the member's consent records (purpose, version, granted, withdrawn).
  - `GET /me/self-identification` → `{ identities, consentedAt } | null`.
  - `PUT /me/self-identification { identities, consentVersion }`:
    - `consentVersion` must equal the current `SELF_ID_CONSENT_VERSION`;
    - creates or updates the consent and the document;
    - `no-store`.
  - `DELETE /me/self-identification` → hard-deletes the document and sets `withdrawnAt` on the active consent; 204.
- **Logging:** request logging redacts these bodies (check pino's `redact` paths cover `identities`).
- **Deletion:** `processDeletion` hard-deletes `SelfIdentification`; consent and agreement records are deleted with the account too. *(Default: nothing is kept after deletion, as there's no legal need yet; revisit with advice.)*
- **Tests:**
  - grant, update, withdraw (the document is gone, `withdrawnAt` is set), re-grant (a new consent record);
  - the wrong consent version is refused;
  - another user can't read someone else's;
  - deletion clears everything.
- **Done when:** OpenAPI is updated and all checks pass. `docs/decisions.md` gets a "Profiles, consent and self-identification" section: storage isolation, no use, withdrawal, and the custom-tag risk.

### 3. App: contract, mock and session state
- **`src/api/types.ts`:**
  - `ProfileOptions`, `MyProfile` (full own profile), `ProfileInput`, `SelfIdentification`, `ConsentRecord`, `IdentityOption = 'black' | 'redhead'`;
  - the new error codes.
- **`BlingerApi`:** `getProfileOptions()`, `getMyProfile()`, `saveMyProfile(input)`, `getSelfIdentification()`, `saveSelfIdentification(identities, consentVersion)`, `withdrawSelfIdentification()`, `getConsents()`.
- **Implementations:** in `http-api.ts` and the mock. The mock keeps the same limits, guards and error codes, and holds a small area and interest list.
- **Session provider:**
  - exposes `onboarding: 'loading' | 'needed' | 'underage' | 'complete'`, from `getMyProfile()` (404 → `needed`, `UNDERAGE` → `underage`) after sign-in and on refresh;
  - `completeOnboarding()` sets it to `complete` and invalidates the discovery queries;
  - the demo session is `complete`.
- **Pure logic** in `src/features/onboarding/` with unit tests:
  - `age.ts` (`ageOn(birthDate, today)`, `parseDob(day, month, year)` with validation messages);
  - `nearest-area.ts` (haversine over `areas`, returning the id only);
  - `profile-validation.ts` (mirrors the server limits, using the options' `limits`);
  - `interest-tags.ts` (normalise, dedupe, custom-tag checks matching the server).
- **Done when:** typecheck, lint and tests pass, and the app still behaves as before for the demo and existing sessions.

### 4. App: onboarding flow and routing
- **Install:** `npx expo install expo-location`, plus the plugin in `app.json` with only `locationWhenInUsePermission` (text in Decisions). Read the SDK 58 docs (`https://docs.expo.dev/versions/v58.0.0/sdk/location/`) and the `expo-router` skill before writing.
- **Routes:** `src/app/onboarding/_layout.tsx` (Stack, no back on the first step, header progress label) with thin route files: `agreements`, `birthday`, `basics` (name and area), `interests` (goals and interests), `about` (bio and prompt, skippable), `identity` (self-ID, skippable), `underage`.
- **Root layout:**
  - `Stack.Protected guard={signedIn && onboarding === 'needed'}` for onboarding;
  - `underage` is its own guard;
  - the existing tabs guard becomes `signedIn && onboarding === 'complete'`;
  - `BrandedLoadingScreen` stays up while `onboarding === 'loading'`;
  - public pages are unaffected.
- **Screens** in `src/features/onboarding/` use `Screen`, `AppText`, `Button`, `TextField`, `Chip` and theme tokens only. Every step:
  - shows a plain heading;
  - supports dynamic type;
  - has 44pt/48dp targets;
  - shows errors as text next to the field;
  - keeps a sticky "Continue" button that is disabled with a reason until valid.
- **Area step:**
  - an explanation, then "Use my location" (requests permission at `Accuracy.Lowest`, then `nearestArea`, then shows "Near *Leeds*?" with Change);
  - "Choose instead" opens a searchable list;
  - after permission is denied, a short note and the list. No location code runs on web unless the member taps the button.
- **Interests step:**
  - grouped chips (selected state shown by an icon and a label, not colour alone);
  - a counter: "3–10 chosen";
  - "Add your own" (up to 3) with inline validation.
- **Saving:** the `about` step's Continue (or Skip) calls `saveMyProfile`, which sets `onboarding = complete` only after the `identity` step. Self-ID saves separately. If it fails, the member can continue without it, with a message.
- **Identity step:** the copy from Decisions, two checkboxes (not chips, so they read as optional answers), a consent line tied to the checked items, and equal-weight "Save" and "Skip" buttons. No pre-selection.
- **Underage screen:** plain text, "Sign out" and "Delete account" (the existing flow).
- **Done when:** a new mock account goes through every step, the demo still starts in the tabs, and typecheck, lint and tests pass.

### 5. App: edit profile and privacy settings
- **Profile tab:** shows the member's own card preview (reuse `ProfileCard` read-only, with no actions), plus "Edit profile" and "Privacy".
- **`profile/edit` (modal):** the same fields and components as onboarding, prefilled. DOB is shown read-only with "Contact support to change your date of birth". Saves with `saveMyProfile`; on success the profile and discovery queries are invalidated.
- **`profile/privacy` (modal):**
  - self-identification: the current answer or "Not shared", with Change and "Withdraw and delete";
  - withdrawing asks for confirmation ("This deletes your answer now. You can add it again later."), then calls `DELETE`;
  - a consent history list (purpose, date given, date withdrawn);
  - the location note ("Blinger never stores your location").
- **Coach profile reviewer:** uses `GET /profiles/me` fields where it already asks for bio and interests (prefill only).
- **Done when:** editing round-trips with the mock and the local API, withdrawal removes the answer, and typecheck, lint and tests pass.

### 6. Copy, docs and store notes
- **`/privacy` page and Support FAQ:** add the three short sections (location, DOB, self-ID). Every new text and fill pairing gets a contrast test row.
- **`docs/release-urls.md`:** the store privacy-label and Data safety changes as a checklist for the user.
- **`assets/ATTRIBUTIONS.md`:** "UK area centres: public geographic coordinates, compiled for Blinger" (no third-party dataset copied).
- **AGENTS.md:** the updates below, applied only when the user asks.

## Verification
- **api-blinger:** `npm run typecheck`, `npm run lint`, `npm run format:check`, the unit and integration tests (run one worker at a time with heap limits), and `npm run build`.
- **blinger:** `npm run typecheck`, `npm run lint`, `npm test`, `npm run doctor`.
- **Mock flows (web preview):**
  - a new account goes through all steps;
  - Continue stays disabled with a visible reason for: a 17-year-old DOB; 31 February; 2 interests; 11 interests; a custom tag containing a URL;
  - the identity step's Skip and Save;
  - the edit round-trip;
  - withdrawal;
  - the underage path ends on the adults-only screen with sign-out and delete.
- **Device (Argent on the dev build, against the local API):**
  - fresh Google or Apple sign-in → onboarding;
  - permission allowed → nearest city suggested; permission denied → list;
  - finishing onboarding → Discover shows fixtures, and the new member is visible to a second account;
  - VoiceOver/TalkBack labels on chips and checkboxes;
  - largest text size;
  - relaunching mid-onboarding resumes correctly.
- **Database check (local Mongo):**
  - the profile has no coordinates;
  - `birthDate` is present but not in any discovery response (inspect network logs);
  - `SelfIdentification` exists only after Save and is gone after Withdraw;
  - the consent record shows `withdrawnAt`.
- **End to end:** sign in fresh → onboard with self-ID → like a fixture that liked you → match → edit the bio → withdraw self-ID → delete the account. Afterwards the user, profile, decisions, consents and self-ID are all gone (reports kept).

## AGENTS.md updates
- **Navigation:** a third guard for onboarding (`signedIn && onboarding === 'needed'`), plus `underage`; the tabs need `onboarding === 'complete'`. `profile/edit` and `profile/privacy` are modals.
- **Data:**
  - the API refuses discovery, likes and Coach with `PROFILE_REQUIRED` until onboarding is done;
  - DOB is private and locked after onboarding, and other members see only the age;
  - area is an `areaId` from a server list, picked on the device from location or by hand, and coordinates never leave the device.
- **Privacy (new bullet):**
  - Self-identification is optional, under explicit consent, stored only in `SelfIdentification`, never shown, matched, logged or sent to AI or analytics, and hard-deleted on withdrawal.
  - Onboarding answers stay in memory, never in AsyncStorage.
  - Custom interest tags are unmoderated until the moderation plan; the blocklist is a stopgap.

## Result
Built on 2026-12-04 in api-blinger and the app. No commits made.

**api-blinger**
- `profiles` module: `profile-options.ts` (70 UK areas, 59 curated interests in 7 groups, 10 prompts, `AGREEMENT_VERSION`, limits), `text-guards.ts` (links, @handles, phone numbers, blocklist), `age.ts` (UK date, 29 February rule), `profiles.service.ts` (`getMine`, `save`, `ageCheck`, age worked out on read from the private `birthDate`), `profiles.routes.ts`, `profiles.openapi.ts`. The `Agreement` model records Terms acceptance.
- Routes: `GET /profiles/options`, `GET/PUT /profiles/me`, `POST /profiles/me/age-check`. Discovery and likes use `requireActive` (409 `PROFILE_REQUIRED`); `/users/me` `onboarding.profileComplete` is now real.
- `consent` module: `Consent` and `SelfIdentification` models; `GET /me/consents` and `GET/PUT/DELETE /me/self-identification`. Logs redact `*.identities` and `*.birthDate`. Requesting deletion removes self-identification at once; the deletion job removes the profile, agreements and consents.
- Error codes: `PROFILE_REQUIRED`, `UNDERAGE`, `DOB_LOCKED`, `INVALID_INTEREST`, `INVALID_TEXT`, `AGREEMENT_REQUIRED`, `CONSENT_OUTDATED`.
- Seed uses `birthDate`/`areaId`, clears legacy `age`, and `--for` now activates the dev account and records the Terms.
- `docs/decisions.md` gains "Profiles, consent and self-identification"; `docs/openapi.json` is regenerated.

**App**
- `expo-location ~58.0.24`, with the plugin's when-in-use text. `app.json` blocks Android's precise and background location permissions.
- Types, `BlingerApi.me.*` and the HTTP client gain options, save, age check, self-ID and consents. The mock has `profile-store.ts` and `profile-options.ts` with the same rules and codes. Apple/Google mock members start without a profile; the demo member is already onboarded.
- `src/features/onboarding/`:
  - pure rules with tests (`rules/age.ts`, `nearest-area.ts`, `profile-text.ts`, `interests.ts`, `onboarding-status.ts`);
  - the in-memory draft;
  - six steps (`agreements`, `birthday`, `basics`, `interests`, `about`, `identity`);
  - pickers (area, goals, interests, prompt);
  - `useNearestArea`, `useFinishOnboarding`, `UnderageScreen`, `ProfileLoadError`.
- Routes: `onboarding/*`, `underage`, `profile/edit`, `profile/privacy`. Root guards are `needed` → onboarding, `underage` → adults-only screen, `complete` → tabs. Legal and delete stay available to any signed-in member. `index` redirects by status.
- UI: `ToggleChip` and `CheckboxRow`. The Profile tab shows name, age, area, bio, prompt and all interests, plus Edit profile and Privacy. Common Ground and Spark Coach use curated and custom interests, and the Profile Studio starts from the saved bio.
- Copy: `/privacy` gains location, date of birth and self-identification sections; Support wording fixed (self-ID is never shown); new contrast rows. `docs/release-urls.md` has a store privacy checklist; `assets/ATTRIBUTIONS.md` has a Data lists note.

**Deviations from the plan**
- Added `POST /profiles/me/age-check`, so the under-18 lockout happens at the birthday step, not only at the final save.
- `/ai/*` is not gated by `PROFILE_REQUIRED`: it is metered, and the app only offers Coach after onboarding. This keeps billing tests and behaviour unchanged.
- Onboarding status comes from `useOnboardingStatus()` (the shared `['me']` query), not the session provider.
- Nothing is saved until "finish" (profile, then the optional self-ID), so leaving the app restarts onboarding from step 1.
- The Profile tab uses a summary card, not a read-only `ProfileCard`.

**Checks run**
- api-blinger: prettier ✅, typecheck ✅, eslint ✅, 95 unit/security/HTTP tests ✅, 57 MongoDB integration tests ✅ (14 new for profiles and consent), build ✅.
- App: typecheck ✅, `expo lint` ✅, 123 jest tests ✅ (17 suites, including new rules, status and mock-onboarding tests), expo-doctor 20/20 ✅.

**Not yet verified**
- The flows on a device or the web preview, against the mock or the local API.
- Location permission on Android with precise location blocked.
- VoiceOver/TalkBack and the largest text size.
- The end-to-end check.
All are planned with Argent once the dev build is installed (it must include `expo-location`).

