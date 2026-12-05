# prompts/ — feature plans

Each file here is a self-contained plan for one feature, written before any app code and kept afterwards as the record of what was built and why. A fresh agent session must be able to build a plan from the root `AGENTS.md` plus that one file.

## Rules

- **Naming:** `NN-feature-name.md`, numbered in build order (`01-`, `02-`…). Never renumber or reuse a number.
- **Start from `TEMPLATE.md`.** Keep its headings and order: Goal, Decisions, Out of scope, Steps, Verification, AGENTS.md updates.
- **Status line** is one of `draft` → `approved` → `done` (or `abandoned`, with a one-line reason). No app code is written for a `draft` plan: the user approves it first.
- **Steps** are full prompts: the files, context and APIs each step needs, and what "done" looks like. Each step leaves the app running, type-checking and linting.
- **Decisions** list every answer and default the plan relies on, one line each, including anything that touches privacy, safety, consent or sensitive data (AGENTS.md › Release and compliance gates).
- **Verification** names concrete commands (`npm run typecheck`, `npm run lint`, `npm test`, `npm run doctor`) and flows to try on a device or the web preview, ending with an end-to-end check.
- **When done:** add `## Result` (what changed, checks actually run with outcomes, known gaps), set `Status: done`, and move lasting decisions into the root `AGENTS.md`.
- **Read old plans only when relevant**, picked by file name. The root `AGENTS.md` is the source of truth when they disagree.
- Plans contain no secrets, real member data or real people's photos.

## Index

| # | Plan | Status |
|---|------|--------|
| 01 | [Phase 1: foundation, design system, welcome and discovery](01-phase-1-foundation.md) | done |
| 02 | [App icon, splash screen and brand components](02-branding-icon-splash.md) | done |
| 03 | [RevenueCat, Blinger Plus and Spark Coach](03-revenuecat-blinger-plus.md) | done |
| 04 | [Account deletion, Support page, web deploy and EAS Metadata](04-account-deletion-support-web.md) | done |
| 05 | [Real API: sign-in, discovery, likes, safety and billing](05-real-api-auth-discovery-billing.md) | done |
| 06 | [Onboarding, your profile, consent and optional self-identification](06-onboarding-profile.md) | done |
| 07 | [Matches list, match profile, unmatch and Break the Ice](07-matches-break-the-ice.md) | done |
| 08 | [Chat between matches](08-chat.md) | done |
| 09 | [Profile photos: camera, library, uploads and signed serving](09-profile-photos.md) | approved |
| 10 | [Email sign-in, gender, goals step and staging mode](10-email-sign-in-gender-goals.md) | approved |
| 11 | [Email and password accounts, toasts and the photos step](11-email-password-accounts.md) | approved |
| 12 | [Main photo face check](12-main-photo-face-check.md) | approved |
