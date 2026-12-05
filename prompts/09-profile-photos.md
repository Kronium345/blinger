# 09 · Profile photos

Status: approved

## Goal
Members can add up to 6 photos to their profile, taken with the in-app camera or chosen from their library, and reorder or delete them. api-blinger receives each upload with multer and re-encodes it with sharp. Re-encoding removes all metadata, including GPS location, and makes a full-size image and a thumbnail. Photos are stored privately in MongoDB GridFS and served only through short-lived signed URLs. Photos show on Discover cards, in Matches and in chat headers in place of the abstract art; members without photos keep the art.

## Decisions
Your choices (2026-12-04) are marked ✅; my proposed defaults are marked *(proposed)*.

**Storage and serving**
- ✅ **Storage: MongoDB GridFS**, behind a `PhotoStorage` interface (`put`, `stream`, `delete`), so it can move to a private S3 or R2 bucket later without changing routes.
  - Bucket `photos`, holding two files per photo (full size and thumbnail).
  - A `Photo` document holds the metadata: `{ _id, ownerId, position, fullFileId, thumbFileId, width, height, status, createdAt }`.
  - Capacity: the free Atlas tier is 512 MB, roughly 2,000 photos at about 250 KB for both sizes. Watch it before a beta.
- **Signed URLs** *(proposed)*: profile views return `photos: [{ id, url, thumbUrl, alt }]`.
  - Each URL looks like `/api/v1/photos/:id/:size?exp=<unix>&sig=<HMAC-SHA256>`, signed with a new server secret, `PHOTO_URL_SECRET` (Render only, never in the app).
  - URLs expire after 1 hour. They are issued only to members allowed to see that profile; blocked and hidden profiles get no URL.
  - The URL is checked without a bearer token, so `expo-image` can load and cache it.
  - Responses are `Cache-Control: private, max-age=3600` and `Content-Type: image/jpeg`.
  - A deleted photo, or an owner who is blocked, hidden or deleted, returns 404 even with a valid signature.
  - **Why signed URLs instead of the bearer header:** access tokens last 15 minutes, which would break image caching, and AGENTS.md asks for "signed access".

**Moderation**
- ✅ **Visible immediately.** A new photo is `status: 'visible'` and shows in Discover straight away. Reporting is the only safeguard.
  - **Risk, to record in `docs/decisions.md`:** an adult dating app with unmoderated photos is exposed under Apple 1.2, Google Play's UGC and dating policies, and the UK Online Safety Act.
  - **Mitigations in this plan:**
    - The status field exists, so a later moderation plan can switch new uploads to `pending` with one config flag, `PHOTO_DEFAULT_STATUS`, without a migration.
    - Report reasons already include "Inappropriate or explicit content".
    - `npm run photos:hide -- <photoId>` lets you take a photo down by hand.
    - A report links the reported member's current photo ids in `Report.evidence.photoIds`, so the photos can be reviewed even after deletion. A reported photo's files are kept for the safety retention period, but hidden.
  - No automated nudity detection in this plan. It would be a new paid service needing your approval.
- **Community rules in the app** *(proposed)*: a short note above the upload button: "Photos of you only. No nudity, no children, no contact details or QR codes. Breaking these gets photos removed and may end your account." It is plain text, not a pop-up.

**Uploads and processing**
- ✅ **Processing with sharp**, a new api-blinger dependency (open source, Apache-2.0):
  - multer keeps the upload in memory, one file at a time, with a 10 MB limit and only `image/jpeg`, `image/png`, `image/heic`/`heif` and `image/webp` accepted;
  - sharp reads the image; anything that isn't an image gives `400 INVALID_IMAGE`;
  - it applies the EXIF orientation, then removes all metadata;
  - it resizes to at most 1600 px on the long side, as JPEG quality 82, and makes a 400 px thumbnail.
  - Smaller than 400×400 → `400 IMAGE_TOO_SMALL`.
  - HEIC decoding depends on sharp's bundled libvips. If it can't decode HEIC on Render, the app converts to JPEG before upload (see the next point).
- **The app also prepares the image** *(proposed)*: `expo-image-manipulator` resizes to at most 2048 px and saves as JPEG before upload. This means smaller mobile uploads, and HEIC never reaches the server. One more `npx expo install` package.
- **Limits:** at most 6 photos (`409 PHOTO_LIMIT`), and 20 uploads an hour per member (per-member rate limit).
- **Alt text:** `alt` is "Photo {n} of {name}". Members can't write alt text in this plan.

**Capture in the app**
- ✅ **Camera and library:**
  - `expo-camera` (`CameraView`) for an in-app camera screen with front and back switch and a large shutter button;
  - `expo-image-picker` for choosing from the library, square crop on, one at a time.
  - Both are installed with `npx expo install` (expo-camera wasn't found in this project's package.json, so I'll install it here) and need a new native build.
  - **Permissions:** camera is asked for only when you open the camera; the library uses the system photo picker, which needs no full-library permission on Android 13+ or iOS 14+. Denied permissions show a plain explanation and an "Open settings" button.
  - **Config:** the `app.json` plugins for expo-camera and expo-image-picker use plain purpose strings ("Blinger uses the camera so you can take profile photos."). Microphone permission is off (`recordAudioAndroid: false`, no mic string).
- **Where photos are managed:** Profile › Edit profile gets a "Photos" grid of 6 slots. Each slot can add, view, move left or right, or delete (with a confirmation). Moving uses buttons, not drag, so it works with a screen reader.
- **Onboarding** *(proposed)*: an optional "Add photos" step after "About". Photos aren't required to finish onboarding, so members can keep the abstract art.

**Privacy and deletion**
- **Deleting a photo** hard-deletes the files and the document straight away, unless the photo is in a report's evidence; then it's hidden and kept for the retention period.
- **Account deletion** deletes all of the member's photos, with the same report exception.
- **Never used elsewhere:** photos are never sent to AI, analytics or logs (logs record photo ids and sizes only).
- **No face detection or appearance features:** photos are never used for matching, ranking or inferring anything about anyone (AGENTS.md › Mission).
- **Fixtures** keep the abstract `ProfileArt`. Seed and demo data never get stock photos or faces.

**API shape** (api-blinger, `/api/v1`)
- `POST /profiles/me/photos`: `multipart/form-data`, field `photo`, with an Idempotency-Key. Returns `201 MyPhoto`. Errors: `400 INVALID_IMAGE` / `IMAGE_TOO_SMALL`, `409 PHOTO_LIMIT`, `413 PAYLOAD_TOO_LARGE`, `415 UNSUPPORTED_MEDIA_TYPE`.
- `PUT /profiles/me/photos/order { photoIds: string[] }`: the full new order.
- `DELETE /profiles/me/photos/:photoId` → 204.
- `GET /photos/:photoId/:size(full|thumb)?exp&sig`: the image bytes (no bearer token; the signature is checked). Rate-limited per IP.
- Profile views (`/profiles/me`, discovery, likes received, matches, match detail) return signed `photos` in position order.
- **Mock:** uploads keep the local file URI in memory, never on disk beyond what the picker already wrote, with the same limits and errors. The demo shows real photos only for the member's own session; fixtures stay as art.

## Out of scope
- Moderation queue, moderator tools and automated image screening (a later moderation plan; switching to `pending` is one config flag).
- Photo verification, selfie checks and age estimation.
- Photos in chat messages; video and Live Photos.
- Moving storage to S3 or R2 (the interface is ready; a later decision).
- Member-written alt text, filters and editing beyond the square crop.

## Steps

### 1. api-blinger: storage, uploads, signed serving
**Context:**
- `src/modules/profiles/` (model, service, routes, OpenAPI);
- `src/database/models.ts` and `mongo.ts` (GridFS bucket from `connection.db`);
- `src/config/index.ts` (`PHOTO_URL_SECRET`, `PHOTO_DEFAULT_STATUS`);
- `src/lib/errors.ts`; `src/middleware/rate-limit.ts`;
- the safety and users services (report evidence and deletion);
- `scripts/`; `docs/decisions.md`; `render.yaml`.

**Build:**
1. `npm install sharp`, and `@types/multer` as a dev dependency if it's missing. Check that the Render native runtime installs sharp's prebuilt binary (`linux-x64`).
2. `PhotoStorage`, built on GridFS, plus a `Photo` model with a unique `(ownerId, position)` index (rewritten on reorder within a transaction, or two-phase).
3. Upload route: multer `memoryStorage`, limits, fileFilter → sharp pipeline → store both sizes → `Photo` document. On failure, clean up the files that were written.
4. `signPhotoUrl` / `verifyPhotoSignature`, using HMAC with a timing-safe comparison. Wire signed `photos` into `profiles.view` (it needs the viewer, to avoid signing for blocked members).
5. Image route: verify the signature and expiry, check the photo is visible and its owner showable, stream from GridFS with cache headers. Exempt it from the JSON body parser and keep it on the IP limiter.
6. Reorder and delete; account deletion removes photos; a report saves `evidence.photoIds` and marks those photos as retained.
7. `scripts/photos-hide.ts`; config validation (the secret must be at least 32 characters in production); `render.yaml` gets `PHOTO_URL_SECRET` as `sync: false`.
8. Error codes `INVALID_IMAGE`, `IMAGE_TOO_SMALL` and `PHOTO_LIMIT`; OpenAPI (multipart); a decisions.md entry including the moderation risk.
9. **Tests:**
   - **unit:** signature valid, expired and tampered; the sharp pipeline removes EXIF GPS (a fixture JPEG with GPS tags, made with sharp in the test);
   - **integration:**
     - upload, then list, then serve; a 7th upload gives 409; a non-image gives 400;
     - reorder and delete;
     - a blocked viewer gets no URL and a 404 on an old URL; an expired URL gives 403 or 404;
     - deletion removes the files; a reported photo is retained but not served.

**Done when:** `npm run check` and the integration tests pass.

### 2. blinger: contract, mock, packages
**Context:** `src/api/{types,blinger-api}.ts`, `src/api/http/http-api.ts` (multipart via `FormData` with `{ uri, name, type }`; no JSON content type), `src/api/mock/*` and `app.json`.

**Build:**
1. `npx expo install expo-camera expo-image-picker expo-image-manipulator`; app.json plugins with the purpose strings and the mic off; check with `npx expo-doctor`.
2. `PhotoRef` gains `thumbUrl`; new `MyPhoto`; `api.me.photos.upload(file)`, `reorder(ids)` and `remove(id)`; the error codes.
3. Mock: in-memory photos per member, with the same limits and errors.
4. Unit tests for the mock and for the FormData request shape.

**Done when:** typecheck and jest pass, and doctor passes.

### 3. blinger: camera, picker, photo grid, display
**Context:** `src/features/profile/` (edit profile), `src/features/onboarding/steps/`, `src/features/discovery/profile-card.tsx`, the matches screens, and `src/components/ui/`.

**Build:**
1. `src/features/photos/`:
   - `usePhotoActions()` covers pick, capture, resize and convert to JPEG (manipulator), upload with progress and errors, reorder and remove;
   - `CameraScreen` route `profile/camera` (modal) with `CameraView`, a flip button, the shutter, and the permission states;
   - `PhotoGrid`: 6 slots, each with an accessible label ("Photo 2 of 4. Actions available"), and Move earlier, Move later and Delete actions.
2. Edit profile shows the photo grid and the community note; onboarding gets an optional photos step.
3. Display: `ProfileCard`, match rows, the match profile and the chat header use `photos[0]` (thumbnails in lists) with `expo-image` caching and a blurhash-free placeholder (the abstract art) while loading. Signed URLs are refreshed by refetching the profile query when an image fails (403 or 404).
4. Report sheet: no change needed (evidence is collected on the server).
5. Accessibility: alt text, 44/48 pt targets, reduced motion (no grid animations), and errors announced.

**Done when:** typecheck, lint, tests and doctor pass, and it's checked on the Android dev build (new build needed for the native modules).

### 4. Docs and close-out
- **Privacy screen › "Your photos":** where they're stored, metadata removed, who sees them, deletion, report retention.
- **`docs/release-urls.md`:** App Store *Photos or Videos* (collected, linked, not for tracking); Play Data safety *Photos and videos › Photos*; camera permission declarations; reviewer note on reporting photos.
- **`assets/ATTRIBUTIONS.md`:** no new assets. Record sharp's licence in the API's notes if needed (the repo has no licence files, by your choice).
- The plan index, `## Result` and AGENTS.md updates.

## Verification
- **api-blinger:** `npm run check`; `npm run test:integration -- --maxWorkers=1 --no-file-parallelism`.
- **blinger:** `npm run typecheck`, `npm run lint`, `npm test -- --runInBand`, `npm run doctor`.
- **New Android dev build** (native modules added), then on the phone with the real API (local or Render):
  1. Take a photo with the camera.
  2. Pick one from the library.
  3. Reorder them, then delete one.
  4. Check another test member sees the photo on your Discover card and in Matches.
  5. Check a blocked member no longer gets it.
  6. Check downloaded images have no EXIF (`exiftool` on a fetched URL).
  7. Check the URL stops working after an hour or after you delete the photo.
- **Permission flows:** deny the camera, then use "Open settings"; the limited photo picker.

## AGENTS.md updates
- **New bullet "Photos":**
  - GridFS behind `PhotoStorage`;
  - sharp re-encode (metadata removed, 1600 px and 400 px thumbnail); multer limits; 6 max;
  - signed 1-hour URLs (`PHOTO_URL_SECRET`);
  - visible immediately (risk recorded; `PHOTO_DEFAULT_STATUS` to switch to review); manual hide script; report evidence keeps photo ids;
  - never used for matching or AI, never inferred from;
  - fixtures stay abstract.
- **Profiles bullet:** photos are optional.
- **Data bullet:** the image URL is unauthenticated but signed.

## Result

Built 2026-12-04/05. Status stays `approved` until the on-device checks below are run on a new native build.

**api-blinger**
- `src/modules/photos/`: `photo.model.ts` (`photo_records`; partial unique `(ownerId, uploadKey)` for retries), `photo-storage.ts` (GridFS bucket `photos`), `image-pipeline.ts` (sharp), `photo-url.ts` (HMAC over photo, size, expiry **and viewer**; expiry rounded to the quarter hour), `photos.service.ts`, `photos.routes.ts`, `photos.openapi.ts`.
- Signed photos added to discovery, received likes, undo, the matches list and match detail (`photos.decorate`). Safety: reports copy `evidence.photoIds` and mark photos retained. Account deletion job deletes photos first.
- Config: `PHOTO_URL_SECRET` (≥ 32 characters; random per process outside production; `render.yaml` `generateValue`), `PHOTO_DEFAULT_STATUS`. Errors: `INVALID_IMAGE`, `IMAGE_TOO_SMALL`, `PHOTO_LIMIT`. Script: `npm run photos:hide -- <photoId>`. `docs/decisions.md` › "Profile photos", with the moderation risk recorded.
- Differences from the plan: the signature includes the viewer, so a block takes effect on old links straight away. Reordering updates positions with no unique `(ownerId, position)` index; ordering ties fall back to `createdAt`. Without a secret in production, photos are left out of views (not an error).

**blinger**
- Packages: `expo-camera`, `expo-image-picker`, `expo-image-manipulator` (installed with `npx expo install`). `app.json` plugins: camera purpose string, microphone off, no barcode scanning; picker without mic.
- Contract: `PhotoRef.thumbUrl`, `MyPhoto`, `PhotoFile`, `PHOTO_LIMIT`; `api.me.photos.{list,upload,reorder,remove}`. The HTTP client sends `FormData` without a JSON content type and makes signed paths absolute (`absolutePhotoUrls`). Mock: `photo-store.ts`.
- `src/features/photos/`: `prepare-photo.ts`, `use-photo-actions.ts`, `photo-grid.tsx`, `photo-manager.tsx` (community note), `camera-screen.tsx` + `camera-route.tsx`, `photos-step-screen.tsx`, `profile-picture.tsx`, `photo-step.ts` and `use-photo-step-prompt.ts`, `photo-errors.ts`, `photo-order.ts`.
- Routes: `profile/photos` and `profile/camera`, both full-screen modals. Edit profile shows the photo grid. The optional step opens once after onboarding saves the profile; uploads need a profile, so it can't come before the final save.
- Display: `ProfilePicture` on cards, match rows, the match profile and the chat header.
- Native modules load lazily (`import()`), so a build made before this plan still starts. The camera then shows "Camera unavailable"; the picker shows an update message.
- Privacy screen › "Your photos"; `docs/release-urls.md` plan 09 checklist; contrast row for the selected-photo outline; AGENTS.md › Photos and Navigation.

**Checks run**
- api-blinger: `npm run check` ✅ (lint, format, typecheck, 106 unit tests, build); integration ✅ 81/81 (`--maxWorkers=1 --no-file-parallelism`), including 7 new photo tests: EXIF/GPS removed, tampered, other-viewer and expired links, limit, retry, reorder and delete, block, report retention, deletion.
- blinger: `npm run typecheck` ✅, `npm run lint` ✅, `npx jest --runInBand` ✅ 149/149, `npm run doctor` ✅ 20/20, `expo export --platform android --max-workers 1` ✅.
- **Not run:** every on-device check in Verification. The phone wasn't connected, and the native modules need a new development build.

**Known gaps**
- Photos are visible without review (accepted risk). expo-image's disk cache keeps viewed photos on the device until evicted, including after a block.
- The web build has no in-app camera; the library picker is used instead.
