# 07 · Matches list, match profile, unmatch and Break the Ice

Status: done

## Goal
When two members like each other, the match appears on the Matches tab for both of them. Tapping a match opens the other member's profile, with a shared **Break the Ice** question. Each answers privately, and both answers are revealed only once both have answered. Either member can skip the question, unmatch, or report and block from the match. Chat itself comes in plan 08.

## Decisions
Defaults marked *(proposed)* are recommendations awaiting your confirmation when you approve this plan.

**Matches**
- **Free for everyone.** Matches, the match profile, Break the Ice, unmatch, report and block are never gated by Blinger Plus (AGENTS.md › Membership).
- **What a match shows.** The other member's existing profile view (`ProfileView` / `DiscoveryProfile`: name, age, area, goals, interests, bio, prompt, art) plus Common Ground. Nothing extra is revealed by matching: no DOB, location or self-identification.
- **List contents.** Active matches only (`endedAt` unset), newest first, 30 per page with a cursor. A match drops out of both lists when it ends (unmatch, block, report, deletion) or when the other profile stops being showable (suspended, deleting).
- **List row.** Art, name and age, area, and a Break the Ice status in words: "Your turn", "Waiting for them" or "You both answered". Status is never shown by colour alone.
- **"Likes you" stays at the top** of the Matches tab, unchanged (count for Free, list for Plus).

**Unmatch** *(proposed)*
- Ends the match for both people at once (`endedReason: 'unmatched'`). The other member is not notified; the match quietly leaves their list.
- It's permanent: both likes stay recorded, so neither reappears in the other's Discover, and there is no undo.
- Asks for confirmation first: "Unmatch with {name}? You won't see each other again. This can't be undone."
- Their Break the Ice answers for that match are hard-deleted.

**Break the Ice**
- **One question per match**, picked by the server from a curated list of about 20 light, non-sensitive questions (`ICEBREAKER_PROMPTS` in api-blinger, e.g. "What's a small thing that made your week?"). It's assigned when the match is created, deterministically from the match ID, so both members see the same question. No questions about ethnicity, religion, health, sexuality or appearance.
- **Answer:** 1–300 characters, with the same server checks as profile text (links, handles, phone numbers, blocklist → `INVALID_TEXT`). It can't be edited after sending, so the reveal stays fair.
- **Reveal:** the API returns the other member's answer only when both have answered. Before then it returns only whether they have answered.
- **Showing that they've answered** *(proposed: yes)*: "{name} has answered. Answer to see theirs." This is a fact, not pressure copy: no countdowns, streaks or reminders.
- **Skip is client-only** *(proposed)*: "Maybe later" collapses the card on this device and stores nothing on the server. Skipping is never shown to the other member; they keep seeing "Waiting for them". Answering stays possible while the match is active. Nobody is forced to disclose anything.
- **Retention** *(proposed)*:
  - Answers are kept while the match is active.
  - They're hard-deleted when the match ends by unmatch or account deletion.
  - **On report:** the reported member's revealed answer for that match, if any, is copied into the `Report` as evidence for moderation before the match's answers are deleted. Nothing unrevealed is copied.
  - **On block:** answers are deleted.
- **Privacy:** answers are never used for discovery, ranking, analytics, notifications, logs or AI (including Spark Coach) without a new decision.

**Notifications**
- No push in this plan; push tokens arrive with server push later.
- The existing in-app "It's mutual!" banner stays. Matches refresh when a like creates a match.

**API shape** (api-blinger, under `/api/v1`, all `requireActive` + `PROFILE_REQUIRED`, `Cache-Control: no-store` on reads):
- `GET /matches?cursor=` → `{ items: MatchSummary[], nextCursor }`, where `MatchSummary = { matchId, matchedAt, profile: ProfileView, icebreaker: { status: 'your_turn' | 'waiting' | 'revealed' } }`.
- `GET /matches/:matchId` → `{ matchId, matchedAt, profile, icebreaker: { promptId, question, myAnswer | null, theyAnswered: boolean, theirAnswer | null } }`. `theirAnswer` is non-null only when both answered.
- `PUT /matches/:matchId/icebreaker { answer }` (Idempotency-Key) → the same `icebreaker` object. Errors: `409 ALREADY_ANSWERED`, `422 INVALID_TEXT`.
- `POST /matches/:matchId/unmatch` (Idempotency-Key) → `204`. It's idempotent: unmatching an already-ended match returns 204.
- **No leaks:** a match the caller isn't part of, an ended match, or one with a block either way all return the same `404 NOT_FOUND`.
- **Data model:** a new `IcebreakerResponse` collection `{ matchId, memberId, promptId, answer, createdAt }` with a unique `(matchId, memberId)` index. `Match` gains `icebreakerPromptId`. Existing matches get one lazily on first read.

## Out of scope
- Chat and messages, message reporting and read receipts (plan 08).
- Push notifications for new matches or answers.
- Changing or re-rolling the Break the Ice question; more than one question per match.
- Photos and media; moderation tooling and the appeals queue (a later plan). Reports keep landing in the `Report` collection as today.
- Rematching after an unmatch; an "unmatched" history screen.
- Analytics on matches or answers.

## Steps

### 1. api-blinger: match reads, Break the Ice and unmatch
**Context:**
- `src/modules/matching/` (`matching.model.ts`, `matching.service.ts`, `matching.routes.ts`, `matching.openapi.ts`);
- `src/modules/safety/safety.service.ts` (block and report end matches);
- `src/modules/users/users.service.ts` (deletion ends matches with `'deleted'`);
- `src/modules/profiles/profile-options.ts` and the profile text checks in `profiles.service.ts`;
- `src/lib/errors.ts` (add `ALREADY_ANSWERED`);
- `docs/decisions.md`.

**Build:**
1. Add `ICEBREAKER_PROMPTS` (id + question) next to the profile options. Pick the prompt from a stable hash of the match ID.
2. Add `icebreakerResponseSchema` and the `Match.icebreakerPromptId` field, and register the model and its indexes (`scripts/db-indexes.ts`).
3. **Service methods:**
   - `listMatches(user, { cursor })`: active matches where the user is `userA` or `userB`, minus blocks either way and non-showable profiles. Sort by `createdAt` desc, `_id` desc, using a compound cursor.
   - `getMatch(user, matchId)`.
   - `answerIcebreaker(user, matchId, answer, idempotencyKey)`: insert, and treat a duplicate key as `ALREADY_ANSWERED`. Two simultaneous answers must both end up revealed.
   - `unmatch(user, matchId)`.
4. Reuse the profile text validator for answers.
5. **Hook into the existing flows:**
   - When `safety.block`, `safety.report` or user deletion ends a match, delete that match's `IcebreakerResponse` rows.
   - For `report`, first copy the reported member's answer into the report's evidence, only when both had answered.
6. Add the routes with Zod `strictObject` schemas, register them in OpenAPI, and run `npm run openapi:generate`.
7. **Tests** (`tests/unit` and `tests/integration/matching.mongo.test.ts`):
   - the list excludes ended, blocked and deleted matches;
   - a non-member, an ended match and a blocked pair all get 404;
   - answers stay hidden until both have answered, and two concurrent answers both reveal;
   - a second answer gets 409, and bad text gets 422;
   - unmatch is idempotent, hides the match for both and deletes the answers;
   - a report copies only a revealed answer;
   - cursor paging works.
8. Add a `docs/decisions.md` entry for unmatch semantics and answer retention.

**Done when:** `npm run check` and `npm run test:integration` pass (with `--maxWorkers=1 --no-file-parallelism` on this machine), and the OpenAPI JSON includes the new paths.

### 2. blinger: API contract and mock
**Context:**
- `src/api/types.ts`, `src/api/blinger-api.ts` and `src/api/http/http-api.ts`;
- `src/api/mock/{mock-api,fixtures}.ts`;
- `src/api/__tests__/`.

**Build:**
1. Add the types `MatchSummary`, `MatchDetail` and `Icebreaker`, matching the server exactly, and a `matches` namespace on `BlingerApi`: `list(cursor?)`, `get(matchId)`, `answer(matchId, text)` and `unmatch(matchId)`. Add `ALREADY_ANSWERED` to the error codes.
2. **HTTP client:** idempotency keys on `PUT` and `POST`.
3. **Mock:**
   - Keep a real match store: liking a member who liked you creates a match with a stable ID, and the existing `match-${id}` becomes the store's ID.
   - Block, report and unmatch end matches and clear answers.
   - Mirror the same limits and errors as the server.
   - Seed the demo member with one existing fictional match whose other side has already answered, so the reveal can be tried.
4. **Unit tests** (`src/api/__tests__/match-store.test.ts`): match on a mutual like, the reveal rules, `ALREADY_ANSWERED`, unmatch, block ending a match, and `PROFILE_REQUIRED` before onboarding.

**Done when:** typecheck passes and the jest suite is green.

### 3. blinger: Matches tab list and match screen
**Context:**
- `src/app/(tabs)/matches.tsx`, `src/app/(tabs)/coach/_layout.tsx` (the nested Stack pattern) and `src/app/(tabs)/_layout.web.tsx`;
- `src/features/matches/`;
- `src/features/discovery/use-discovery.ts` (refresh matches on a match);
- `src/features/safety/safety-sheet.tsx`;
- `src/components/ui/tab-bar-clearance.ts`;
- `src/theme/`.

**Build:**
1. **Routes:** replace `(tabs)/matches.tsx` with `(tabs)/matches/_layout.tsx` (a Stack, styled like Coach), `index.tsx` and `[matchId].tsx`, all thin re-exports. Check that the web JS tabs still resolve `matches`.
2. **`MatchesScreen`:**
   - `LikesYou`, then the match rows from `useInfiniteQuery(['matches', userId])`, keeping the existing empty state.
   - Pull to refresh, and the tab-bar clearance.
   - Each row is a `Pressable` with an accessibility label, e.g. "Amara, 29, South London. Your turn to break the ice", and a 44/48 pt target.
3. **`MatchScreen`:**
   - **Header and profile:** art, name, age and area; Common Ground (`findCommonGround`); goals, interests, bio and prompt.
   - **Break the Ice card**, by state:
     - Not answered: the question, a `TextField` (300-character counter), "Send answer" and "Maybe later".
     - Answered, waiting: "Waiting for {name}"; if they've answered, "{name} has answered. Answer to see theirs."
     - Both answered: both answers, labelled "You" and "{name}".
   - **"Maybe later"** stores a per-match flag in memory only (a session-scoped Map), never AsyncStorage.
   - **Actions:**
     - **Report or block** opens the existing safety sheet.
     - **Unmatch** shows a confirmation, calls `matches.unmatch`, then goes back and refreshes.
     - Ending a match from either route invalidates `['matches']` and `received`.
   - **Chat note:** "Messaging is coming soon." (plain, honest copy).
4. **Discover:** when `decide` returns `matched`, invalidate `['matches', userId]`.
5. **Errors:**
   - A 404 on the match screen shows "This match is no longer available" with a Back button.
   - `INVALID_TEXT` shows inline under the field.
   - Network errors show a banner, and the typed answer is kept.
6. **Design rules:** tokens only; `AppText` and `Button`; a contrast-test row for any new text/fill pairing; reduced motion respected; nothing that classifies people by colour.

**Done when:** typecheck, lint, tests and doctor pass, and the web preview shows the list, the match screen and the reveal using the mock.

### 4. Docs and close-out
- `src/features/legal/privacy-screen.tsx`: add a short "Matches and Break the Ice" section covering what's shared with a match, when answers are revealed and when they're deleted.
- `docs/release-urls.md`: add Break the Ice answers (user content) to the privacy-declaration checklist (Privacy Policy, App Store privacy labels, Play Data safety).
- `prompts/AGENTS.md` index; `## Result`; and the AGENTS.md updates below.

## Verification
- **api-blinger:** `npm run check`; `npm run test:integration -- --maxWorkers=1 --no-file-parallelism`.
- **blinger:** `npm run typecheck`, `npm run lint`, `npm test -- --runInBand`, `npm run doctor`.
- **Mock flow** (web preview or device, demo session):
  1. Like a member who liked you. Expected: the banner appears, they show in Matches with "Your turn", and the "Likes you" count drops.
  2. Open the seeded match and answer. Expected: both answers are revealed.
  3. Open the new match and answer. Expected: "Waiting for {name}".
  4. Tap "Maybe later". Expected: the card collapses and returns on the next app launch.
  5. Unmatch. Expected: a confirmation, then the match is gone from the list and the profile doesn't come back in Discover.
  6. Block from a match. Expected: the match is gone.
  7. Screen reader. Expected: rows and actions announce clearly.
  8. Large text. Expected: no clipping.
- **Real API** (local Mongo): two test members like each other, both see the match, answers reveal only after both answer, unmatch ends it for both, and a third member gets 404 on the match ID.
- **End to end on a device dev build:** sign in, finish onboarding, match with a seeded fixture member, break the ice, then unmatch. Every bottom action stays clear of the tab bar.

## AGENTS.md updates
- **Navigation bullet:** the Matches tab is now a nested Stack (`(tabs)/matches/index`, `(tabs)/matches/[matchId]`).
- **New bullet "Matches and Break the Ice":**
  - Matches are free.
  - Only active matches are listed, and an ended match is a 404 for both members.
  - Unmatch is permanent and silent.
  - Break the Ice is one server-picked question per match; answers are revealed only when both have answered and can't be edited.
  - Skip is client-only.
  - Answers are deleted when a match ends; on a report, only a revealed answer is copied as evidence.
  - Answers are never used for discovery, analytics, notifications, logs or AI.
- **Product differentiation › Break the Ice:** no change to the rule; it is now implemented as described above.

## Result

Built with the recommended defaults (approved 2026-12-04).

**api-blinger**
- New `src/modules/matches/` (`icebreaker.model.ts`, `icebreaker-prompts.ts` with 20 questions, `matches.service.ts`, `matches.routes.ts`, `matches.openapi.ts`), mounted in `app.ts` and wired in `container.ts`.
- New `IcebreakerResponse` model; `Match.icebreakerPromptId`; `Report.evidence`; error code `ALREADY_ANSWERED`.
- Block, report and account deletion now delete the match's answers; a report copies the reported member's answer first, only if it had been revealed.
- `docs/openapi.json` regenerated (4 new paths); `docs/decisions.md` › "Matches and Break the Ice".

**blinger**
- `src/api`: the `Icebreaker`, `MatchSummary` and `MatchDetail` types, `api.matches.*`, the HTTP client and a mock `match-store.ts`. The demo member has a seeded fictional match with Zara, who has already answered. The mock's report now also blocks, as the server does.
- Routes: `(tabs)/matches/_layout.tsx` (a Stack), `index.tsx` and `[matchId].tsx`, replacing `(tabs)/matches.tsx`.
- `src/features/matches/`: `matches-screen.tsx` (Likes you, then matches, pull to refresh, "Show more"), `match-screen.tsx` (profile, Common Ground, Break the Ice, report or block, an in-screen unmatch confirmation, the "Messaging is coming soon" note) and `match-keys.ts`.
- Discover, Likes you and the safety sheet now refresh matches.
- Privacy screen › "Matches and Break the Ice"; `docs/release-urls.md` checklist; the AGENTS.md Navigation bullet and a new "Matches and Break the Ice" bullet.

**Deviations from the plan**
- Bad answer text is `400 INVALID_TEXT`, not 422, to match the existing profile text errors.
- An empty or too-long answer is `400 VALIDATION_ERROR`.
- The unmatch confirmation is in the screen rather than a native alert, so it also works on web.
- No new colour pairings, so no contrast rows were added.

**Checks run**
- api-blinger: `tsc` ✅; `eslint .` ✅; `prettier --check .` ✅; vitest unit 97/97 ✅; integration 66/66 ✅ (9 new matches tests); `npm run build` ✅.
- blinger: `tsc` ✅; `expo lint` ✅; jest 129/129 ✅ (6 new mock tests); expo-doctor 20/20 ✅.
- The web dev server bundled and rendered `/matches` without errors.

**Not checked:** the screens in a browser or on a device (the Chrome extension wasn't connected and Argent had no device), and the real-API flow against a local Mongo outside the integration tests.
