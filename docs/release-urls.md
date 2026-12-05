# Store URLs, web deploy and EAS Metadata

The website is the Expo web build: the welcome screen and demo, plus three public pages that work without signing in. It is hosted on EAS Hosting. EAS Hosting is paid, with a free tier: check your plan at https://expo.dev/pricing.

| Page | Route | Used for |
|---|---|---|
| Support | `/support` | App Store "Support URL", Play "Website"/contact |
| Privacy | `/privacy` (links to the policy below) | Optional; the stores can use the policy link directly |
| Delete account | `/delete-account` | Google Play "Delete account URL", App Store "Privacy choices URL" |
| Privacy Policy | https://www.privacypolicies.com/live/bdba32b0-2ba9-4400-8fc1-1ee01f64c6e2 | Both stores' "Privacy policy URL" |

The support email (`SUPPORT_EMAIL`) and the policy link live in `src/lib/app-info.ts`.

## One-time setup
```bash
npx eas-cli@latest login
npx eas-cli@latest init        # creates/links the Expo project and writes its projectId into app.json
```

## Deploy the website
```bash
npm run web:export             # expo export --platform web --max-workers 1  → dist/
npm run web:deploy             # preview deployment; prints a preview URL
npm run web:deploy:prod        # production; prints https://<subdomain>.expo.app
```
- **Subdomain:** the first deploy asks you to choose one. `store.config.json` assumes `blinger`. If you pick another, update the four URLs there.
- **Check before publishing a URL anywhere:** open `/support`, `/privacy` and `/delete-account` in a private window, signed out. Each should load directly.
- **Memory:** on this 8 GB machine, close other apps before exporting; Metro can run out of memory.

## Google Play Console (by hand)
EAS Metadata does not support Google Play, so enter these yourself:
- **App content → Privacy policy:** the privacypolicies.com link.
- **App content → Data safety → Data deletion:**
  - "Delete account URL": `https://blinger.expo.app/delete-account`;
  - in-app deletion: Profile → Delete account.
- **Store settings → Store listing contact details:**
  - Email: `awolowodaniel@yahoo.ie`;
  - Website: `https://blinger.expo.app/support`.
- **Data safety form:** also covers what's collected (account identifiers, profile and optional self-identification, messages, purchase history via RevenueCat) and whether it's encrypted in transit and deletable. Answer it from the Privacy Policy's actual processing.
- **App content → Target audience:** 18+ only (dating). Complete the dating-app and child-safety declarations, including the CSAE policy link and a safety contact.

## App Store listing (EAS Metadata)
`store.config.json` holds the listing (en-GB), age rating answers and App Review details. The review notes point reviewers to "Explore demo profiles", so no demo password is stored in the repo.
```bash
npm run metadata:lint          # validate store.config.json
npm run metadata:push          # upload to App Store Connect (needs an app record and a version)
```
- **`metadata:pull` overwrites `store.config.json`** with what's in App Store Connect. Commit or back up first.
- **Before pushing, confirm in App Store Connect:**
  - the age rating: a dating app must be 18+; the file sets the 17+ override and Korea 19+;
  - Apple's newer age-rating questions (messaging/chat, user-generated content, age assurance), which this schema version may not cover;
  - the subtitle and keywords.

## Privacy declarations after onboarding (plan 06), for you to update

The app now collects a date of birth, a coarse area and, optionally, self-identification. Update with qualified advice:

- [ ] **Privacy Policy** (external URL): location used on the device only and not stored; date of birth kept private and
      used for the 18+ check; optional self-identification (special category data) under explicit consent, never shown,
      matched or shared, withdrawable in Profile › Privacy; retention and deletion of each.
- [ ] **Terms of Use / Community Guidelines** published at the Terms URL. The in-app guidelines are in
      `src/features/onboarding/steps/agreements-step.tsx`; the accepted version is `AGREEMENT_VERSION` in api-blinger.
- [ ] **App Store privacy labels:** Contact Info none added; *Sensitive Info* (self-identification): collected, linked
      to the user, not used for tracking, optional; *Other User Content* (bio, prompt, interests); *User ID*. Approximate
      location is **not collected** (only the chosen area, which is profile content).
- [ ] **Google Play Data safety:** *Personal info › Race and ethnicity*: collected, optional, not shared; *Personal
      info › Other info* (date of birth, profile text); approximate location **not collected**. The Android build blocks
      the precise and background location permissions (`app.json` › `android.blockedPermissions`).
- [ ] **DPIA and legal review** of self-identification before real members use it.

## Privacy declarations after matches (plan 07), for you to update

- [ ] **Privacy Policy:** Break the Ice answers (user content shared with one match, revealed only once both have
      answered, deleted when the match ends; a revealed answer is kept with a report for moderation for the safety
      retention period).
- [ ] **App Store privacy labels / Google Play Data safety:** Break the Ice answers count as *Other User Content* /
      *Messages or other in-app content*: collected, linked to the user, not used for tracking or ads.

## Privacy declarations and review notes after chat (plan 08), for you to update

- [ ] **Privacy Policy:** chat messages (shared only with the match; deleted when the match ends; a reported message
      and up to 10 before it kept with the report for the safety retention period; not used for ads, analytics or AI).
- [ ] **App Store privacy labels:** *Emails or Text Messages* / *Other User Content*: collected, linked to the user,
      not used for tracking.
- [ ] **Google Play Data safety:** *Messages › Other in-app messages*: collected, not shared, deletable (unmatch or
      account deletion).
- [ ] **Review notes (Apple 1.2, Play UGC policy):** every message can be reported (long press or the screen-reader
      action "Report message"), and every match can be blocked or unmatched from the chat's profile screen; blocking
      ends the conversation for both members immediately.

## Privacy declarations and review notes after profile photos (plan 09), for you to update

- **App Store privacy (App Privacy):** add *User Content › Photos or Videos*: collected, linked to the user, used for App Functionality only, not used for tracking.
- **Google Play Data safety:** add *Photos and videos › Photos*: collected, not shared, for App functionality; processed (re-encoded) on the server; users can request deletion (Delete account) and delete photos in the app.
- **Permissions:** Android `CAMERA` only (no `RECORD_AUDIO`; the camera and image-picker plugins block it). iOS `NSCameraUsageDescription` and `NSPhotoLibraryUsageDescription`; no microphone string. The library uses the system photo picker (no full-library access on Android 13+ / iOS 14+).
- **Reviewer notes:** photos can be reported from any card, match, profile or message (Report › reason); a report keeps the reported member's photos as evidence. Explain that photos are currently visible immediately and that an operator can take one down at once (`npm run photos:hide` in api-blinger) until a review queue exists.
- **api-blinger on Render:** set `PHOTO_URL_SECRET` (render.yaml generates it on a new Blueprint sync; add it by hand on an existing service: at least 32 random characters). Without it, photos are hidden and uploads return 503. Leave `PHOTO_DEFAULT_STATUS=visible` until moderation exists.
- **New native build:** expo-camera, expo-image-picker and expo-image-manipulator are native modules: rebuild the Android and iOS development builds before testing.

## Email sign-in, gender and staging mode (plan 10), for you to update

- **App Store privacy (App Privacy):** add *Contact Info › Email Address*: collected, linked to the user, used for App Functionality (sign-in) only, not used for tracking. Gender and "Show me" fall under *Sensitive Info* if you treat "Show me" as orientation-revealing (recommended): collected, linked, App Functionality only.
- **Google Play Data safety:** add *Personal info › Email address* (account management) and *Personal info › Sexual orientation / Other info* for "Show me" and gender: collected, not shared, App functionality, deletable (Delete account).
- **Reviewer account (changed in plan 11):** set `REVIEW_EMAIL` and `REVIEW_PASSWORD` (10+ characters) on Render, and remove `REVIEW_CODE`. App Review taps **Sign in with email** and uses that address and password; no sign-up or email is needed. Put both in App Store Connect › App Review Information and Play Console › App access. Change the password after review.
- **Gmail (sends the codes, as in api-oq-agile-athletes):** on the Google account, turn on 2-Step Verification, then create an app password (Google Account › Security › App passwords). On Render set `EMAIL_USER` (the Gmail address) and `EMAIL_APP_PASSWORD` (the 16 characters; spaces don't matter). Optional `MAIL_FROM` changes the display name, e.g. `Blinger <you@gmail.com>`. Members see that address, and Gmail limits how many messages an account sends a day: before launch, move to a transactional provider on a Blinger domain. Without these in production, email sign-in returns 503 and Apple/Google still work.
- **Demo button:** "Explore demo profiles" shows only in development builds and mock (preview) builds, never in a store build talking to the API.
- **Staging mode until launch:** the Render service runs with `DEPLOY_ENV=staging`, which serves the FICTIONAL fixtures (header `X-Blinger-Environment: staging`) and allows `npm run db:seed`. Fixtures now have gender and "Show me".

### Launch checklist (before any real member can sign up)

1. On Render set `DEPLOY_ENV=production` (fixtures stop being served at once).
2. From a shell with the production `MONGODB_URI`, run `npm run db:unseed` in api-blinger (removes fixture accounts, profiles, likes, matches, messages and Break the Ice answers; real members are never touched).
3. Change `REVIEW_PASSWORD` (and change `REVIEW_EMAIL` if it was shared widely).
4. Open Discover with a fresh account and check it shows no fixtures; check responses no longer carry `X-Blinger-Environment`.
5. Revisit the binary gender decision and get legal review of the lawful basis for "Show me" (see api-blinger `docs/decisions.md`).

## Email and password accounts (plan 11), for you to update

- **Render:** replace `REVIEW_CODE` with `REVIEW_PASSWORD` (10+ characters). Leaving `REVIEW_CODE` set does nothing; leaving `REVIEW_EMAIL` without `REVIEW_PASSWORD` stops the server starting.
- **App Store privacy / Play Data safety:** no new data types (email was declared in plan 10). Passwords are stored only as a bcrypt hash; say so if a form asks about credentials.
- **Existing email accounts from plan 10 (staging only):** they have no password; use **Forgot password?** once to set one.
- **No new native build** is needed for plan 11 (react-native-toast-message is JavaScript). A build made before plan 09 still needs replacing for photos.

## Main photo face check (plan 12), for you to update

- **Privacy policy (web) and DPIA:** add that the first photo must show one person, that Blinger's own server counts faces in each uploaded photo automatically (YuNet, an open-source detector running inside api-blinger; no third party), that only the result (one face / none / several) is stored, visible only to the member, and that no face templates are made, so this is face *detection*, not biometric identification. DPIA: automated processing of photos with no legal or similarly significant effect (a refused photo can still be used as photo 2–6); risks are false refusals and uneven accuracy across skin tones and lighting, mitigated by the evaluation in plan 12 and by allowing any photo outside slot 1. Get legal review before launch.
- **App Store privacy / Play Data safety:** no new data types (photos were declared in plan 09). If a form asks whether photos are processed, say they are re-encoded and checked on the server for the number of faces.
- **Render:** `FACE_CHECK=on` comes from render.yaml on a Blueprint sync; on an existing service it defaults to on anyway. The model file ships in the repository (`models/`, 232 KB) and `onnxruntime-node` installs its Linux binaries with `npm ci` (about 290 MB in node_modules on disk; memory use about 140 MB in testing). After deploying, run `npm run photos:check-faces` once from a shell with the production `MONGODB_URI` to check photos uploaded before plan 12.
- **No new native build** is needed for plan 12 (the check runs on the server).

