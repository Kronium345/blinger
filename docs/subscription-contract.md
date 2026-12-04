# Blinger Plus: mobile ↔ api-blinger contract

The mobile app's mock (`src/api/mock/membership-store.ts`, `mock-api.ts`) implements exactly these rules; api-blinger must match them. Base path `/api/v1`, responses `{ data }`, errors `{ error: { code, message, requestId } }`. Types are in `src/api/types.ts`.

## Authority
- RevenueCat is the billing source of truth; **api-blinger is the only authority for premium access**. The app never grants features from the SDK's customer info. Store events only trigger a refetch.
- RevenueCat `appUserID` = the member's opaque `billingId` (UUID, not the user ID, no PII). `logIn(billingId)` on sign-in, `logOut()` on sign-out.
- Entitlement `blinger_plus`; offering `default`; packages `$rc_monthly`, `$rc_three_month`. Prices always come from the store.

## Routes
| Route | Notes |
|---|---|
| `GET /users/me` | `{ id, billingId }` |
| `GET /subscriptions/me` | `Subscription`: plan, state, entitlementIds, expiresAt, willRenew, store, lastVerifiedAt, capabilities, catalog (free + plus capabilities, so the paywall shows server numbers) |
| `POST /subscriptions/sync` | Server re-reads RevenueCat (REST, secret key server-side) and returns `Subscription`. App polls it after purchase/restore (1, 2, 4, 8, 15 s) and then shows "still confirming". Idempotency-Key. |
| `GET /usage/me` | `Usage`: likes (UTC day), undo (Plus, UTC day), ai (UTC month, plus `daily` for Plus), `aiAvailable` |
| `POST /likes` `{ targetId, action: 'like'\|'pass' }` | Likes count; passes don't. `429 LIKE_LIMIT`. Idempotency-Key. |
| `GET /likes/received` | `{ count, profiles }`; `profiles: null` without `incomingLikes` (honest count, no blurred cards) |
| `POST /likes/undo` | Last pass only, not if since blocked. `403 PLUS_REQUIRED`, `422 NOTHING_TO_UNDO`, `429 UNDO_LIMIT` |
| `POST /ai/profile-coach`, `/ai/conversation-coach`, `/ai/date-planner` | `CoachResult { requestId, suggestions, demo }`. Shared allowance. `400 VALIDATION` (empty or > 1000 chars), `403 PLUS_REQUIRED` (date planner on Free), `429 AI_QUOTA`, `429 AI_DAILY_QUOTA`, `503 AI_UNAVAILABLE`. Reserve → run → commit: failures are never charged. Idempotency-Key. OpenAI key server-side only. |
| `POST /webhooks/revenuecat` | Authorization header check, idempotent on event ID, updates the subscription and invalidates caches |

## Allowances (server-configured)
| | Free | Plus |
|---|---|---|
| Likes / UTC day | 25 | 75 |
| Incoming likes | count only | profiles |
| Undo pass / UTC day | none | 5 |
| Curated discovery, enhanced Common Ground | no | yes |
| Spark Coach / UTC month | 3 | 40 (max 8 / UTC day) |
| AI date ideas | no (manual planner free) | yes |

Upgrading raises ceilings without resetting usage; downgrading keeps usage. Always free: discovery, matching, messaging, basic Common Ground, Break the Ice, manual date planning, report, block, account deletion, privacy controls.

## States
`none`, `active`, `cancelled` (Plus until `expiresAt`, `willRenew: false`), `grace` / `billing_issue` (Plus continues, app shows a payment banner), `expired` (Free), `unknown` (server couldn't verify: Free features keep working).
