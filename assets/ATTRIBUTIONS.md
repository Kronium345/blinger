# Asset attributions

Every bundled image, icon, font or illustration is listed here with its source, licence and approved use
(AGENTS.md › Images and licensing). Add a row before committing a new asset. Member uploads never live in `assets/`.

| Asset | Source | Licence / rights | Model release | Approved use | Added |
|---|---|---|---|---|---|
| `branding/blinger-logo.svg` | Original heart-and-sparkle logo, drawn for Blinger (`src/components/brand/brand-geometry.ts`) | Owned by the project | n/a | Editable logo master | 2026-12-04 |
| `branding/blinger-wordmark.svg` | Original geometric "blinger" wordmark, drawn for Blinger | Owned by the project | n/a | Editable wordmark master | 2026-12-04 |
| `branding/blinger-logo-mark.png`, `branding/blinger-logo-mono.png` | Rendered from the logo | Owned by the project | n/a | Sources for the Android icon script | 2026-12-04 |
| `images/icon.png`, `images/favicon.png` | Rendered from the logo on espresso | Owned by the project | n/a | App icon, web favicon | 2026-12-04 |
| `images/android-icon-foreground.png`, `images/android-icon-monochrome.png` | Rendered from the logo (`scripts/generate-android-adaptive-foreground.mjs`) | Owned by the project | n/a | Android adaptive / themed icon | 2026-12-04 |
| `images/splash-icon.png` | Rendered from the logo | Owned by the project | n/a | Native splash screen | 2026-12-04 |
| `branding/google-g.svg` | Google sign-in branding (copied from havenly) | Google trademark | n/a | "Continue with Google" button only | 2026-12-04 |

Regenerate every logo file with `npm run generate:icons` after changing `brand-geometry.ts` or the palette.

## Fixture artwork

Demo profiles (`src/api/mock/fixtures.ts`) use abstract shapes generated in code (`src/features/discovery/profile-art.tsx`).
They contain no photographs, faces or likenesses and need no release.

## Data lists

The UK area list (town and city centre coordinates in api-blinger `src/modules/profiles/profile-options.ts`, and a
shorter copy in `src/api/mock/profile-options.ts`) is public geographic fact, rounded to about 1 km and compiled for
Blinger. No third-party dataset was copied. Interest and prompt lists are original.

## Not used

The tutorial archive (`TinderAssets.zip`: `LIKE.png`, `nope.png`, `users.js`, `TinderPresentation.pdf`) is **not** in this
repository. See `docs/tutorial-asset-audit.md`. No Unsplash or other stock images are bundled; the Unsplash pages in
AGENTS.md are visual research only and are not cleared for dating-profile use.
