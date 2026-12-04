# Mobile ↔ api-blinger contract

The contract now lives in api-blinger, which implements it:

- **OpenAPI:** `api-blinger/docs/openapi.json` (also served at `/api/v1/openapi.json`, with docs at `/api/v1/docs`, outside production).
- **Decisions:** `api-blinger/docs/decisions.md` (sessions, discovery, likes, safety, billing).

The app mirrors it in `src/api/types.ts` and `src/api/http/http-api.ts`; the mock (`src/api/mock/`) follows the same shapes, limits and error codes so the demo behaves like the server.

## Billing flow (unchanged)
1. Signed in: `GET /users/me`, then `Purchases.logIn(billingId)`. The billing ID is an opaque UUID, never the user ID or email, and is never sent back to the API.
2. After a purchase or restore: `POST /subscriptions/sync`, then poll `GET /subscriptions/me` at 1, 2, 4, 8 and 15 s (inside the server's 6-a-minute sync limit) until `plan` is `plus`; otherwise show "still confirming".
3. What the app shows comes only from `GET /subscriptions/me` (state, capabilities, `catalog` of both plans) and `GET /usage/me` (`quotas.likes.daily`, `quotas.undo.daily`, `quotas.sparkCoach.monthly` / `.daily`). Store SDK events only trigger a refetch.
4. Signed out: `Purchases.logOut()`.

## RevenueCat setup
Entitlement `blinger_plus`; offering `default` with `$rc_monthly` and `$rc_three_month`. Products: App Store `blinger_plus_monthly`, `blinger_plus_quarterly`; Play subscription `blinger_plus` with base plans `monthly`, `quarterly`. The webhook goes to `https://api-blinger.onrender.com/api/v1/webhooks/revenuecat`.
