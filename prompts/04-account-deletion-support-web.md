# 04 · Account deletion, Support page, web deploy and EAS Metadata

Status: done

## Goal
Google Play and the App Store get three working public URLs: Support, Privacy Policy and Delete account. Members can delete their account from inside the app. The website deploys with EAS Hosting, and the App Store listing lives in `store.config.json` for EAS Metadata.

## Decisions
- **Pattern:** follows Havenly. Thin public routes `src/app/support.tsx`, `privacy.tsx` and `delete-account.tsx` render screens built on a shared `LegalPage` component (back button, title, intro, sections, readable width on desktop). The pages are rewritten for Blinger, not copied text.
- **Public routes:** they sit outside both `Stack.Protected` guards, so they work signed in, signed out and on the web.
- **Deletion:** both a web page and an in-app flow (user's choice).
- **Support email:** `awolowodaniel@yahoo.ie`, the same as Havenly (user's choice), held in one constant `SUPPORT_EMAIL` in `src/lib/app-info.ts`.
- **Privacy Policy URL:** `https://www.privacypolicies.com/live/bdba32b0-2ba9-4400-8fc1-1ee01f64c6e2`.
  - It becomes the default for `EXPO_PUBLIC_PRIVACY_URL`, so the paywall's Privacy link opens it.
  - The `/privacy` page is a short Blinger page that links to it, so the store's privacy URL can be either.
- **Terms:** still unset, so the paywall shows "draft, not yet published". No placeholder terms are written.
- **Website:** the whole web app (welcome screen plus demo with fictional profiles) and the public pages (user's choice). `web.output` stays `static`, which EAS Hosting serves as-is.
- **In-app deletion:**
  - Profile → "Delete account" opens a confirm screen: what is deleted, what is kept, a note that a store subscription is cancelled separately, and a "Manage subscription" link that doesn't block deletion.
  - It calls `DELETE /users/me`. Apple and Google members re-sign-in first to send a fresh provider token, as the backend spec requires re-auth for deletion; demo sessions skip this.
  - On success the session is cleared, RevenueCat logs out and the member lands on Welcome.
  - The mock removes that member's discovery, blocks, likes, membership usage and store link.
- **EAS Metadata covers the App Store only.** It can't push Google Play listings, so the Play listing, Data safety form and deletion URL are typed into Play Console using the URLs this produces.
- **`store.config.json`:**
  - Blinger copy (name, subtitle, description, keywords) and URLs on the EAS Hosting domain.
  - Review contact copied from Havenly's name, email and phone.
  - **No demo password in the file:** demo credentials are left blank. Reviewers can use "Try the demo", which needs no account.
  - Age-rating answers suited to a dating app with chat and user content; you confirm them in App Store Connect.
- **`eas.json`:** development, preview and production profiles like Havenly's (remote app version, arm64-only Android builds, auto-increment in production).
- **What I don't run:** `eas init`, `eas deploy`, `eas metadata:push` and any build. They create or change things in your Expo and Apple accounts, so you run them.

## Out of scope
- Data export.
- Server-side deletion jobs (they belong to api-blinger).
- Terms of Use text.
- Play Console Data safety answers (you fill these in; listed below).
- Custom domains.

## Steps
### 1. Public pages
- `src/lib/app-info.ts`: SUPPORT_EMAIL, PRIVACY_POLICY_URL, WEB_URL.
- `src/features/legal/legal-page.tsx`: Blinger's version of Havenly's LegalPage, using AppText, tokens and an accessible back button.
- `support-screen.tsx` covers:
  - account and sign-in;
  - Blinger Plus billing (store-managed, how to cancel and restore);
  - Spark Coach allowances;
  - safety (report and block are free, how to report urgently);
  - privacy;
  - deleting an account.
  It ends with an "Email support" button that falls back to a banner showing the address.
- `privacy-screen.tsx`: one paragraph and a button that opens the policy link.
- `delete-account-screen.tsx` covers:
  - the in-app steps, and an email request without the app (deleted within 30 days, confirmed by email);
  - what is deleted: account, profile, photos, likes, matches, messages, prompt answers, Spark Coach usage;
  - what is kept: minimal safety records (reports and moderation decisions) for the retention period, and store payment records kept by Apple, Google and RevenueCat;
  - that a subscription is cancelled separately in the store.
- Routes in `src/app/` and `Stack.Screen`s outside the guards.
- `legal/[doc]` uses the privacy URL by default.

### 2. In-app deletion
- `api.users.deleteMe({ providerToken? })` in the `BlingerApi` contract, the HTTP client (`DELETE /users/me`) and the mock.
- Mock tests: data is gone, the next sign-in starts fresh, and nothing leaks.
- `src/features/profile/delete-account-flow.tsx`: a modal route `account/delete` with the explanation, a re-auth step and a destructive Button.
- After deletion: signOut, then billing logOut. The Profile card gets a "Delete account" entry.

### 3. EAS config and metadata
- `eas.json`, `store.config.json`, and package scripts:
  - `web:export` (`expo export -p web --max-workers 1`);
  - `web:deploy` (`eas deploy`);
  - `web:deploy:prod` (`eas deploy --prod`);
  - `metadata:pull` / `metadata:push`.
- `docs/release-urls.md` holds the commands and the Play Console fields.

### 4. Close out
- Typecheck, lint, tests and doctor.
- A web export with `--max-workers 1` (reported if memory fails).
- Result section; this plan marked done.

## Verification
- Signed out, open `/support`, `/privacy` and `/delete-account` in the web preview: each renders without signing in, and the back button goes to Welcome.
- In the app, the demo account deletes itself from Profile. It lands on Welcome, and signing in again shows a fresh account with no Plus and an empty likes count.
- Unit tests cover deletion in the mock.
- `store.config.json` passes `eas metadata:lint` if the CLI can run here.

## AGENTS.md updates
Proposed, not applied (AGENTS.md is edited only when you ask): a "Legal and store" decision listing the public routes, SUPPORT_EMAIL location, the privacy URL, and that deletion lives in Profile and on `/delete-account`.

## Result
Steps 1–3 are built.
- **Public pages:** `/support`, `/privacy` and `/delete-account`, with links from Welcome and Profile.
- **In-app deletion:** `account/delete`, a re-auth hook on the Apple and Google sign-in, `deleteMe` in the contract, the HTTP client and the mock, and a `danger` Button variant.
- **Config:** `eas.json`, `store.config.json` (en-GB) and npm scripts.
- **Docs:** `docs/release-urls.md`.

Checks:
- ✅ typecheck and lint;
- ✅ `jest --runInBand`: 12 suites, 85 tests, including deletion: re-auth required, data and billing link removed, other accounts untouched;
- ✅ `store.config.json` and `eas.json` parse and meet Apple's length limits.

Not verified: expo-doctor, `eas metadata:lint`, the web export and a browser check of the pages. Each was interrupted when memory ran out.
