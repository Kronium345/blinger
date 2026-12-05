# 12 · Main photo face check

Status: approved

## Goal
A member's main photo (slot 1) must show exactly one clear face. api-blinger counts faces in every upload with the YuNet face detector, refuses any photo that would become the main photo unless it shows exactly one clear face, and allows any photo in slots 2–6. The app explains why a photo can't be the main one.

## Decisions
- **What it is:** face *detection* (count faces), never face *recognition*. No face data is stored: no crops, coordinates, landmarks or templates. It can't confirm the face is the member's own; identity verification stays out of scope (biometric, special category data).
- **Model:** YuNet (OpenCV Zoo, `face_detection_yunet_2023mar.onnx`, MIT licence), run in api-blinger with `onnxruntime-node` on the CPU. Owner's decision 2026-12-05. Model file and its MIT licence committed under `models/` in api-blinger; recorded in api-blinger's docs.
- **Where:** server only, inside api-blinger (not a separate Render service, no on-phone MediaPipe check). Owner's decision 2026-12-05. Behind a `FaceCounter` interface so it can move to its own service later.
- **Memory (Render free plan, 512 MB):** the model loads lazily on the first upload and stays loaded; one inference at a time (a simple queue); input is the already re-encoded JPEG, letterboxed to 640 × 640 by sharp.
- **The rule:** a photo is `solo` when YuNet finds exactly one face that passes both thresholds (score ≥ `FACE_MIN_SCORE`, default 0.8; box area ≥ `FACE_MIN_AREA`, default 3% of the photo). Smaller or low-confidence faces (people far in the background, posters) are ignored. Zero qualifying faces → `none`; two or more → `multiple`. Thresholds are constants, tuned in step 4.
- **Slot 1 only:** uploads into slot 1 (a member with no photos), reorders that put a photo in slot 1, and promotions after a delete or takedown all need `solo`. Slots 2–6 accept anything. Owner's decision 2026-12-05.
- **Refusal:** `422 MAIN_PHOTO_FACE` with `details: { found: 'none' | 'multiple' }`. A refused first upload is not stored. Messages: none → "We couldn't find a clear face. Your main photo needs to show just you, face visible." multiple → "Your main photo needs to show just you. You can add this one as another photo once you have a main photo."
- **Main photo deleted or taken down:** the first remaining `solo` photo moves to slot 1, the rest keep their order. If none is `solo`, other members see no photos (abstract art) until the member adds or moves a solo one; the owner still sees all of them, with a note. Owner's decision 2026-12-05.
- **Stored result:** `faceCheck: 'solo' | 'none' | 'multiple' | 'unchecked'` on each `photo_records` entry. Returned only to the owner (`GET /profiles/me/photos`), never in other members' profile views, never logged with ids, never used for discovery, ranking, matching, AI or analytics.
- **If the check fails** (model load/inference error): a photo going to slots 2–6 is stored as `unchecked`; a photo going to slot 1 is refused with `503 FACE_CHECK_UNAVAILABLE` ("Try again in a moment"). Moving an `unchecked` photo to slot 1 runs the check then.
- **Existing photos:** stored as `unchecked` (shown as before). `npm run photos:check-faces` backfills them; after that, a non-solo main photo is handled like a deleted main photo (promote the first solo one, or show art to others).
- **Mock:** every mock upload is `solo` (the mock can't run the model); same field and error shapes as the server.
- **App UI:** the photo grid marks photos that can't be the main photo ("Can't be main photo" label plus a screen-reader hint); "Earlier" is disabled when it would move such a photo into slot 1; server refusals show inline and as a toast. Profile tab shows "Add a main photo of just you so others can see your photos" when the server would hide them.
- **Accuracy and fairness:** before enabling, run the evaluation script on a consented, varied set of photos (including darker skin tones, glasses, head coverings, side profiles, low light); thresholds must give no noticeable gap between groups. The photos are never committed or uploaded anywhere.
- **Privacy:** privacy screen and policy say photos are checked automatically on our server to count faces for the main photo, nothing about the face is stored, and nothing leaves Blinger's server. DPIA notes updated (automated processing of photos; not biometric identification because no templates are made).

## Out of scope
- Confirming the face is the member's own (selfie verification, liveness), age estimation, nudity or content moderation.
- Any check on the phone before upload (MediaPipe).
- A separate inference service, GPUs, or any third-party API (AWS Rekognition, Google Vision).
- Using face results for anything except the slot-1 rule.

## Steps

### 1. api-blinger: the face counter
- Add `onnxruntime-node` (`npm install onnxruntime-node`; check it installs on Render's Linux x64 Node 24 image and note the size). Download `face_detection_yunet_2023mar.onnx` from OpenCV Zoo (huggingface.co/opencv/face_detection_yunet) into `models/`, with `models/LICENSE-yunet` (MIT, copyright Shiqi Yu) and a SHA-256 in `models/README.md`.
- `src/modules/photos/face-counter.ts`: `interface FaceCounter { count(jpeg: Buffer): Promise<FaceCheck> }` where `FaceCheck = 'solo' | 'none' | 'multiple'`; `createYuNetFaceCounter({ modelPath, minScore, minArea, logger })` loads the session lazily once and runs one inference at a time.
- Preprocessing with sharp: letterbox to 640 × 640, raw 3-channel, convert to the layout and channel order YuNet expects (check the 2023mar model's input name/shape with `session.inputNames` and the OpenCV Zoo `yunet.py` reference: NCHW float32, BGR, 0–255). Keep the scale and padding to map boxes back.
- Post-processing (`yunet-decode.ts`, pure functions): decode the 12 outputs (cls/obj/bbox/kps at strides 8, 16, 32) as OpenCV's `FaceDetectorYN` does (score = sqrt(cls × obj)), map boxes back to the original size, NMS (IoU 0.3), then apply `minScore` and `minArea`, and classify.
- Config: `FACE_MIN_SCORE`, `FACE_MIN_AREA` constants in `config/index.ts`; `FACE_CHECK` env `on`/`off` (default `on`; `off` makes everything `unchecked` and slot 1 accept anything, for local machines that can't load the model).
- Unit tests: decode/NMS/threshold logic on hand-built tensors (one face, two faces, a small background face ignored, low score ignored); one real-model smoke test that a plain gradient image gives `none` (skipped when `FACE_CHECK=off`).
- `scripts/eval-faces.ts` + `npm run faces:eval -- <folder> [--groups groups.csv]`: runs the counter on a local folder, prints counts per file and per group and the misses. Reads only; never copies or uploads the photos.
- Done: `npx tsc --noEmit`, `npm run check` pass; the smoke test runs.

### 2. api-blinger: the slot-1 rule
- `photo.model.ts`: `faceCheck` (enum `solo|none|multiple|unchecked`, default `unchecked`).
- `photos.service.ts` (takes a `FaceCounter`):
  - `upload`: after `processImage`, count faces on `full`. If the photo would be slot 1 and isn't `solo`, refuse (`MAIN_PHOTO_FACE`, nothing stored); counter failure → `unchecked`, or `503 FACE_CHECK_UNAVAILABLE` for slot 1.
  - `reorder`: the new first photo must be `solo`; if `unchecked`, run the check (re-reading the stored full image from GridFS) and save the result.
  - `remove` and `hide` (also `npm run photos:hide`): when slot 1 goes, promote the first `solo` photo; otherwise keep the order.
  - `decorate` (other members' views): return no photos unless photo 1 is `solo` or `unchecked`.
  - `listMine`: include `faceCheck`.
- `src/lib/errors.ts`: `MAIN_PHOTO_FACE` (422, details `found`), `FACE_CHECK_UNAVAILABLE` (503).
- `scripts/check-faces.ts` + `npm run photos:check-faces`: backfills `unchecked` photos (idempotent, one at a time), then applies the promotion rule per member.
- OpenAPI (`photos.openapi.ts`, regenerate `docs/openapi.json`); `docs/decisions.md` "Main photo face check"; `.env.example` and `render.yaml` (`FACE_CHECK`).
- Integration tests with a fake `FaceCounter` (scripted results): refused first upload stores nothing; slot 2 accepts `multiple`; reorder into slot 1 refused / allowed; delete of photo 1 promotes the first solo; no solo left → other viewers get no photos, owner gets all; `unchecked` reorder runs the check; counter failure paths; profile views never include `faceCheck`.
- Done: `npm run check` and the full integration suite pass.

### 3. blinger: contract, mock and UI
- `src/api/types.ts`: `MyPhoto.faceCheck`; error codes. `src/api/mock/mock-api.ts`: uploads are `solo`; reorder/delete follow the same rule.
- `src/features/photos/photo-errors.ts`: messages for `MAIN_PHOTO_FACE` (by `found`) and `FACE_CHECK_UNAVAILABLE`, with tests.
- `photo-grid.tsx` / `photo-manager.tsx`: "Can't be main photo" label on non-solo photos (text, not colour alone), "Earlier" disabled into slot 1 with a hint, the same for screen-reader actions; refusals inline and via `showToast`.
- `src/features/profile/profile-photos.tsx`: the note when photo 1 isn't solo.
- Contrast rows for any new label colours. Done: typecheck, lint, jest, doctor pass.

### 4. Evaluate, privacy text and docs
- With the owner: run `npm run faces:eval` on a consented, varied local photo set; adjust `FACE_MIN_SCORE`/`FACE_MIN_AREA`; record the results (counts only, no photos or names) in the plan's Result.
- Privacy screen section and `docs/release-urls.md` (privacy policy / DPIA wording to add); AGENTS.md Photos rule.
- Device check on the phone against the local API: solo selfie as first photo accepted; group photo as first photo refused with the message; group photo as photo 2 accepted; "Earlier" disabled for it; delete photo 1 → the solo photo becomes main.

## Verification
- api-blinger: `npx tsc --noEmit`, `npm run check`, integration suite (`--maxWorkers=1 --no-file-parallelism`), `npm run openapi:generate` clean.
- blinger: `npm run typecheck`, `npm run lint`, `npm test` (`--runInBand`), `npm run doctor`.
- Memory: run the API locally, upload 10 photos in a row and check the process stays well under 512 MB (`process.memoryUsage()` logged in the eval script).
- Accuracy: the evaluation from step 4, with no noticeable gap between groups.
- End to end on the phone (step 4's device check), with `EXPO_PUBLIC_DATA_SOURCE=api` and api-blinger running locally.

## AGENTS.md updates
- **Photos:** add: "Photo 1 must show exactly one clear face: api-blinger counts faces with YuNet (`onnxruntime-node`, MIT model in `models/`, detection only, no face data stored) on upload, reorder into slot 1 and promotion; slots 2–6 accept anything; `422 MAIN_PHOTO_FACE` (`found: none|multiple`), `503 FACE_CHECK_UNAVAILABLE`; `faceCheck` is owner-only and never used for anything else; deleting photo 1 promotes the first solo photo, otherwise other members see art. No on-phone check." Replace "Never used for discovery, ranking, matching, AI, analytics or any inference about a person" with a version that names the face count as the only automated check.

## Progress (2026-12-05: steps 1–3 built; step 4 waits on the evaluation and device check)
- **api-blinger:** `onnxruntime-node` 1.31.1 (about 294 MB in node_modules, Linux/macOS/Windows binaries included); model `models/face_detection_yunet_2023mar.onnx` (232,589 bytes, SHA-256 `8f2383e4…52fa4`, MIT) with `LICENSE-yunet` and `README.md`. Model input checked with onnxruntime: `input` 1×3×640×640 float32; outputs `cls/obj/bbox/kps_{8,16,32}`. `face-counter.ts`, `yunet-decode.ts`, `FACE_CHECK` env, slot-1 rule in `photos.service.ts` (upload, reorder, remove, hide, decorate, listMine, `checkUnchecked`), `MAIN_PHOTO_FACE` / `FACE_CHECK_UNAVAILABLE`, `npm run photos:check-faces`, `npm run faces:eval`, `photos:hide` now promotes; OpenAPI regenerated; `docs/decisions.md` "Main photo face check".
- **blinger:** `MyPhoto.faceCheck`, `canBeMainPhoto`, `mainPhotoFaceFound`; mock uploads `solo` and same reorder/remove rules; messages in `photo-errors.ts`; `canMovePhoto` / `photosHiddenFromOthers`; grid "Can’t be main" label and screen-reader text; Earlier/Later disabled into slot 1; refusals inline and as a toast; Profile tab and Edit profile notes; privacy screen paragraph; `docs/release-urls.md` plan 12 section. No new colour pairings (badges reuse `surfaceInverse`/`textInverse`).
- **Checks run:** api-blinger tsc ✅, eslint by folder ✅ (whole-repo run out of memory on this machine), prettier ✅, unit 120/120 ✅ (incl. a real-model smoke test), build ✅ (dist finds the model), integration 102/102 ✅ (one run had a one-off failure in "expires links after about an hour" that passed alone and on the full rerun). blinger tsc ✅, eslint on changed files ✅, jest 163/163 ✅, expo-doctor 18/20 (2 checks crashed their `npm explain` subprocess from low memory).
- **Memory:** whole eval process peaked at 142 MB for one photo and 206 MB across 11 photos up to 4200 × 3400 px.
- **Still to do:** the consented accuracy evaluation (tune 0.8 / 3% if needed), the device check, AGENTS.md Photos rule and close-out.
