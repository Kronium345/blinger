# 08 · Chat between matches

Status: done

## Goal
Two matched members can message each other in a simple text chat, reached from the Matches tab. Every message can be reported. Blocking, reporting or unmatching stops the chat for both people at once, and the conversation is then deleted. The Matches list shows each conversation's latest message and whether there's something unread.

## Decisions
Defaults marked *(proposed)* are recommendations awaiting your confirmation when you approve this plan.

**Who can chat**
- **Any active match can chat straight away.** Break the Ice is optional and never a gate (AGENTS.md › Break the Ice: "allow skip and normal chat").
- **Free for everyone.** Chat is never gated by Blinger Plus and has no message quota (AGENTS.md › Membership: chat is never gated).
- **Stops immediately when the match ends.** Unmatch, block, report and account deletion end the match; after that, reading or sending returns the same `404` as any ended match.

**Messages**
- **Text only:** 1–1000 characters, trimmed. No photos, voice, GIFs, reactions or editing in this plan.
- **Text checks** *(proposed)*:
  - The same blocklist as profile text, plus a ban on links (URLs and web addresses) to cut phishing and scams → `400 INVALID_TEXT`.
  - Phone numbers and social handles are **allowed** in chat: unlike a public profile, swapping contacts with a match is normal.
  - The safety tip below covers the risk.
- **Safety tip:** shown once per chat, at the top of a new conversation. "Keep chatting on Blinger until you feel sure. Never send money or share financial details. Report anything that feels off." It's plain copy, not a pop-up.
- **Spam and pressure limits** *(proposed)*:
  - up to 20 messages a minute per sender;
  - up to 10 messages in a row before the other person replies (`429 MESSAGE_LIMIT`: "Wait for {name} to reply").
  - This stops message floods without metering normal conversation.
- **No read receipts or typing indicators** *(proposed)*. Each member's own unread state is tracked so the list can show an unread marker, but the other person never sees whether you've read their message.
- **No unsend or delete** in this plan.
- **Retry-safe sending:** the app gives each message a `clientId` (a UUID). The server keeps one message per `(matchId, senderId, clientId)`, so a retry never sends twice.

**Delivery** *(proposed: polling, no WebSocket yet)*
- **The open chat** asks for new messages every 4 seconds while it's on screen and the app is in the foreground. The Matches list refreshes every 20 seconds while it's on screen. Nothing polls in the background.
- **Why polling:**
  - a single Render instance;
  - no extra infrastructure or sticky sessions;
  - the existing auth and refresh flow is reused unchanged;
  - AGENTS.md says to use Socket.IO "only if needed".
- **Rate-limit budget:** 15 polls a minute fits within the API's general limit of 120 requests a minute per IP, but members sharing one network address (mobile carriers, offices) could hit it. So `GET …/messages` gets its own limiter keyed by user ID.
- **Moving to Socket.IO later** is a separate decision.

**Notifications**
- **No push for new messages yet**, because push tokens need server push (a later plan). AGENTS.md › Notifications: generic text, never names or message content.
- **In the app:** the unread marker on the Matches list, and the badge on the Matches tab *(proposed: a plain count, capped at "9+")*. No banners for incoming messages in this plan.

**Matches list**
- **Order:** most recent activity first, where activity is the latest message or else when you matched. `Match.lastActivityAt` is set when the match is created and on every message.
- **Each row shows** a one-line preview of the latest message ("You: …" for your own), its time, and an unread marker drawn as a dot plus the words "New message" for screen readers, not colour alone.
- **Tapping a row opens the chat.** The chat header opens the match profile screen from plan 07 (Break the Ice, report or block, unmatch).

**Reporting messages**
- **How:** long-press, or the accessibility action "Report message", on any message from the other person opens the existing safety sheet with that message attached.
- **Evidence** *(proposed)*: the report saves the reported message plus up to 10 messages before it from either side, labelled by sender, as context for moderation. All of it is text the reporter has already seen.
- **The report blocks as today**, which ends the match and deletes the conversation after the evidence is saved.

**Retention and privacy**
- **Messages are hard-deleted when the match ends** (unmatch, block, report, account deletion). Report evidence is kept for the safety retention period (docs/decisions.md).
- **Never used elsewhere:** messages are never used for discovery, ranking, analytics, notifications or logs.
- **Kept away from AI:** messages are never sent to AI. Spark Coach's Conversation Coach only sees text the member types or pastes into it, and the chat screen doesn't auto-send anything to it.
- **Server logs** record message IDs and lengths, never message text.
- **App storage:** messages are kept in memory only, in the TanStack Query cache, never in AsyncStorage.

**API shape** (api-blinger, under `/api/v1`, all `requireActive`; `no-store` on reads; the actor always comes from the verified session)
- `GET /matches` items gain `lastMessage: { body, fromMe, sentAt } | null` and `unread: boolean`, and are sorted by `lastActivityAt` desc. The cursor becomes `<lastActivityAt ms>-<matchId>`.
- `GET /matches/:matchId/messages?before=<cursor>&after=<cursor>` returns `{ items: Message[], nextCursor }`:
  - newest first, 50 per page;
  - `after` returns only newer messages, for polling;
  - reading marks the conversation read for the caller.
  - `Message = { id, senderId: 'me' | 'them', body, sentAt, clientId? }`; `clientId` is returned only on your own messages.
- `POST /matches/:matchId/messages { body, clientId }` returns `201 Message`. Errors: `400 INVALID_TEXT`, `400 VALIDATION_ERROR`, `404` (not your match, ended, or blocked), `429 MESSAGE_LIMIT` or `RATE_LIMITED`.
- `POST /reports` accepts an optional `messageId`. It must belong to an active match between the reporter and the target, and come from the target.
- `GET /matches/unread-count` returns `{ count }` (conversations with unread messages), for the tab badge.
- **Data model:**
  - `Message { _id, matchId, senderId, body, clientId, createdAt }`, with indexes on `(matchId, createdAt, _id)` and unique `(matchId, senderId, clientId)`;
  - `Match` gains `lastActivityAt`, `lastMessage` (a denormalised preview of the body, its sender and time) and `readAt: { [memberId]: Date }`.
  - Existing matches get `lastActivityAt = createdAt`, backfilled by `npm run db:indexes` (idempotent).

## Out of scope
- Photos, voice notes, GIFs, reactions, editing, unsending and deleting messages.
- Read receipts, typing indicators and online status.
- Push notifications and Socket.IO or other real-time transport.
- Automated moderation of messages (classifiers or AI), and moderator tools (a later plan). Reports keep landing in `Report`.
- Message search, export or archiving; group chats.
- Spark Coach suggestions inside the chat screen.

## Steps

### 1. api-blinger: messages, list preview and unread
**Context:**
- `src/modules/matches/` (service, routes, OpenAPI, prompts) and `src/modules/matching/matching.service.ts` (`ensureMatch` must set `lastActivityAt`);
- `src/modules/safety/safety.service.ts` (block, report and evidence) and `src/modules/users/users.service.ts` (deletion);
- `src/middleware/rate-limit.ts`, `src/lib/errors.ts` (add `MESSAGE_LIMIT`) and `src/modules/profiles/text-guards.ts`;
- `scripts/db-indexes.ts`;
- `docs/decisions.md`.

**Build:**
1. Add `messageSchema` and register the model. Add `lastActivityAt`, `lastMessage` and `readAt` to `matchSchema`.
2. Backfill `lastActivityAt` in `db:indexes` with an `updateMany` pipeline (`$set: { lastActivityAt: '$createdAt' }` where it's missing).
3. **Text check for chat** (`isAcceptableChatText`): the blocklist plus the URL check only, with no phone or handle checks. Unit-test it.
4. **`sendMessage`:**
   - load the active match, with no block either way;
   - check the text;
   - count the sender's messages since the other person's last message (limit 10);
   - insert, treating a duplicate `clientId` as returning the existing message;
   - update `lastActivityAt`, `lastMessage` and the sender's `readAt`;
   - if the match ended meanwhile, delete what was written and return 404.
5. **`listMessages`:** `before` and `after` cursors, 50 per page, marks the conversation read. **`unreadCount`:** matches where `lastMessage` is from the other person and is newer than your `readAt`.
6. **Per-user limiters** (keyed by user ID): 20 sends a minute per sender on `POST …/messages`, and a limiter on `GET …/messages` that allows 4-second polling with headroom (60 a minute).
7. **Matches list:** sort by `lastActivityAt` and update the cursor; add `lastMessage` and `unread`.
8. **When a match ends:** block, report, unmatch and deletion delete the match's `Message` rows. A report with a `messageId` first copies the reported message and up to 10 before it into `Report.evidence.messages` (`[{ from: 'reporter' | 'reported', body, sentAt }]`).
9. **Logging:** confirm the HTTP logger never records request bodies for these routes.
10. Update OpenAPI, run `npm run openapi:generate`, and add a `docs/decisions.md` entry.
11. **Tests** (integration):
    - send and read for both members;
    - a non-member, an ended match and a blocked pair all get 404;
    - `INVALID_TEXT` for a link; a phone number is allowed;
    - `MESSAGE_LIMIT` on the 11th message in a row, reset by a reply;
    - a duplicate `clientId` is stored once;
    - the `after` polling cursor;
    - unread and the read state;
    - the list is ordered by activity, with previews;
    - unmatch, block and deletion remove messages;
    - report evidence holds only the right messages, and a `messageId` from another match is refused.

**Done when:** `npm run check` and `npm run test:integration` pass (one worker on this machine).

### 2. blinger: API contract and mock
**Context:** `src/api/{types,blinger-api}.ts`, `src/api/http/http-api.ts`, `src/api/mock/{match-store,mock-api,fixtures}.ts` and `src/api/__tests__/`.

**Build:**
1. Add the types `Message` and `LastMessage`, and add `lastMessage` and `unread` on `MatchSummary`.
2. Add `api.matches.messages(matchId, { before?, after? })`, `send(matchId, body, clientId)` and `unreadCount()`. Extend `ReportInput` with an optional `messageId`. Add `MESSAGE_LIMIT` to the error codes.
3. **Mock:** messages live in the match store and follow the same rules (limits, link check, deletion when the match ends).
   - The seeded demo match with Zara gets two fictional opening messages, one unread.
   - Fixture members reply once, after a short delay, with a canned line: "Ha, I love that. What are you up to this weekend?" This happens only in the mock, so polling and unread can be tried in the demo.
4. **Unit tests:** send and read, the limits, the link check, deletion on unmatch and block, unread, and the polling cursor.

**Done when:** typecheck passes and jest is green.

### 3. blinger: chat screen, list previews and tab badge
**Context:**
- `src/app/(tabs)/matches/` and `src/app/(tabs)/_layout.tsx` / `_layout.web.tsx` (badge);
- `src/features/matches/` and `src/features/safety/safety-sheet.tsx` (accept a `messageId` param);
- `src/components/ui/`, `src/theme/` and `src/lib/query-client.ts`.

**Build:**
1. **Route:** add `(tabs)/matches/chat/[matchId].tsx`. A Matches row opens the chat; the profile screen gets a "Send a message" button in place of "Messaging is coming soon".
2. **`ChatScreen`:**
   - **Header:** their name, which opens the match profile.
   - **Messages:** an inverted `FlatList` of bubbles, aligned left or right with a visually hidden "You" or "{name}" label, so the sender isn't shown by colour alone. Day separators, and the safety tip at the top of a new conversation.
   - **Composer:** `KeyboardAvoidingView` (no new dependency); a multiline `TextInput` labelled "Message {name}"; a 1000-character counter shown near the limit; a Send button with a 44/48 pt target.
   - **Sending:** optimistic, with "Sending…", "Not sent. Tap to retry." and the same `clientId` on every retry.
   - **Accessibility:** new incoming messages are announced politely; long-press and the accessibility action "Report message" open the safety sheet with `messageId`.
   - **Polling:** a 4-second `refetchInterval` with `after`, paused when the screen is out of focus or the app is in the background (`useFocusEffect` plus `AppState`, TanStack `focusManager`). Older messages load when you scroll to the top.
   - **Errors:**
     - `404`: "This conversation has ended", with Back.
     - `INVALID_TEXT`: inline under the composer, and the draft is kept.
     - `MESSAGE_LIMIT`: inline "Wait for {name} to reply before sending more."
3. **Matches list:** preview line, time and unread marker on each row; a 20-second `refetchInterval` while focused; activity order comes from the server.
4. **Tab badge:** `unreadCount` polled every 30 seconds while the app is in the foreground. Native tabs use the `NativeTabs.Trigger` badge (check the SDK 58 docs for the exact API); web uses `tabBarBadge`. The count is capped at "9+".
5. **Refreshes:** after a block, report or unmatch, invalidate the matches and messages queries and the unread count.
6. **Design rules:** tokens only; `AppText` and `Button`; new bubble fills (your bubble on `primary` with `onPrimary` text, theirs on `surface` with `text`) get contrast-test rows; tab-bar clearance under the composer; reduced motion respected (no bubble animations).

**Done when:** typecheck, lint, tests and doctor pass, and the web preview shows a working demo chat.

### 4. Docs and close-out
- **Privacy screen:** a "Messages" section covering who sees them, that they're deleted when a match ends, and what a report keeps.
- **`docs/release-urls.md` checklist:** messages as user content in the Privacy Policy, App Store labels (*Other User Content* / *Emails or Text Messages*) and Play Data safety (*Messages › Other in-app messages*).
- **Apple and Google review notes:** chat has in-app reporting and blocking from every message (Apple 1.2; Play UGC policy).
- The `prompts/AGENTS.md` index, `## Result`, and the AGENTS.md updates below.

## Verification
- **api-blinger:** `npm run check`; `npm run test:integration -- --maxWorkers=1 --no-file-parallelism`.
- **blinger:** `npm run typecheck`, `npm run lint`, `npm test -- --runInBand`, `npm run doctor`.
- **Mock flow** (web preview or device, demo session):
  1. Matches shows Zara with a preview and an unread marker, and the tab badge shows 1.
  2. Open the chat. Expected: the marker and the badge clear.
  3. Send a message. Expected: it appears straight away, and Zara's canned reply arrives within about 5 seconds.
  4. Send a link. Expected: inline error, and the draft is kept.
  5. Send 11 messages in a row to a fixture that hasn't replied. Expected: "Wait for … to reply".
  6. Long-press her message and report it. Expected: the chat ends and Zara leaves the list.
  7. Unmatch from the profile. Expected: the chat is gone.
  8. Screen reader. Expected: bubbles announce their sender.
  9. Large text. Expected: the composer stays usable.
  10. The composer stays clear of the tab bar and the keyboard.
- **Real API** (local Mongo, two test members in two browsers or devices): messages arrive within about 4 seconds both ways, unread is right on each side, and a block by either side ends the chat for both within one poll.
- **End to end on a device dev build:** match, chat, background the app (polling stops; check the network logs with Argent if it's available), come back (messages catch up), then report a message.

## AGENTS.md updates
- **Navigation bullet:** add `(tabs)/matches/chat/[matchId]`.
- **New bullet "Chat":**
  - Free and unmetered.
  - Text only, 1–1000 characters; links refused, contact details allowed, plus the safety tip.
  - Limits: 10 messages in a row, 20 a minute.
  - Polling: 4 seconds in an open chat, 20 seconds on the list, 30 seconds for the badge, foreground only; no Socket.IO until decided.
  - `clientId` makes sends retry-safe.
  - No read receipts or typing indicators.
  - Messages are deleted when a match ends; a report keeps the reported message plus 10 before it.
  - Messages are never sent to AI, analytics, notifications or logs, and are never persisted on the device.
- **Notifications bullet:** note that message push needs server push (a later plan) and must stay generic.

## Result

Built with the proposed defaults (approved 2026-12-04).

**api-blinger**
- New `Message` model (`messages`, ObjectId `_id`, unique `(matchId, senderId, clientId)`); `Match` gains `lastActivityAt`, `lastMessage` and `readAt`. `syncIndexes` backfills `lastActivityAt` from `createdAt` (idempotent).
- `GET /matches/:id/messages` (`before` / `after`), `POST /matches/:id/messages`, `GET /matches/unread-count`; `GET /matches` is ordered by activity, with `lastMessage` and `unread`.
- `isAcceptableChatText` (links and blocklist refused, contact details allowed); `MESSAGE_LIMIT` after 10 in a row; per-member limits (90 reads, 20 sends a minute). Chat reads skip the per-IP limiter (`isPollRequest`).
- Unmatch, block, report and deletion delete messages; `POST /reports { messageId }` copies the message plus up to 10 before it into `Report.evidence.messages`.
- OpenAPI regenerated; `docs/decisions.md` › "Chat".

**blinger**
- Contract: `ChatMessage`, `LastMessage`, `MESSAGE_MAX`, `messageCursor`; `api.matches.messages / send / unreadCount`; `ReportInput.messageId`. Mock match store with the same rules, two seeded fictional messages from Zara (one unread) and one canned reply per match about 3 s after your first message.
- `(tabs)/matches/chat/[matchId]` → `ChatScreen` (inverted list, day separators, safety tip, optimistic sends with retry, long press or accessibility action to report, keyboard lift via `useAnimatedKeyboard`, polling paused off-screen and in the background).
- Matches list: preview, time, unread dot plus "NEW"; tapping a row opens the chat. Match profile: "Message {name}" button. Tab badge on native and web tabs. `focusManager` follows `AppState`.
- Privacy screen › "Messages"; `docs/release-urls.md` checklist and review notes; AGENTS.md Navigation, Chat and Notifications bullets.

**Deviations from the plan**
- A message's sender is `from: 'me' | 'them'` (the plan said `senderId`).
- The chat header is the member's name and opens their profile (no separate button).
- Read and poll limit is 90 a minute (shared by list, badge and messages), not 60.
- No new colour pairings (bubbles use `onPrimary` on `primary` and `text` on `surface`), so no contrast rows were added.

**Checks run**
- api-blinger: `npm run check` ✅ (102 unit tests, build); integration 74/74 ✅ (8 new chat tests).
- blinger: `tsc` ✅; `expo lint` ✅; jest 139/139 ✅ (6 mock chat tests, 4 chat logic tests); expo-doctor 20/20 ✅.

**Not checked:** the chat on a device. The Android phone was in use for another app during close-out, so the on-device run is still to do.
