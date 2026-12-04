# Third-party notices

Blinger includes or adapts the following third-party work. Each notice below must be kept with the source code.
Packages installed from npm carry their own licences in `node_modules/` and are not repeated here.

---

## TinderClone (reference for swipe gestures)

Blinger's swipe deck (`src/features/discovery/swipe-deck.tsx`, `swipe-physics.ts`) was written from scratch for
Reanimated 4 and Gesture Handler 3, using the approach in the TinderClone tutorial (pan gesture driving
translate/rotate, like/pass overlays, threshold to fly off) as a technical reference. No Tinder branding, assets,
copy or layouts are used. The notice is kept because the technique was studied and adapted from it.

Source: https://github.com/VadimNotJustDev/TinderClone

```
MIT License

Copyright (c) 2021 Vadim Savin

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## Expo app template

The project was created with `create-expo-app`. The template's licence is kept in [`LICENSE`](LICENSE)
(MIT, Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)). Template screens and assets have been removed;
configuration files (`tsconfig.json`, `eslint.config.js`, `.gitignore`) still derive from it.

---

## Internal ports (same owner)

- `src/components/ui/dynamic-notifications/` and the banner/notification setup in `src/lib/notifications/` are
  ported from the owner's havenly project, which ported them from oq-agile-athletes. Upstream origin of that
  component was not recorded in either project; confirm its licence before any public or open-source release.
- `src/features/auth/use-apple-sign-in.ts`, `use-google-sign-in.ts` and `plugins/with-google-sign-in-ios-scheme.js`
  are adapted from oq-agile-athletes.
- `scripts/generate-brand-assets.mjs` follows the approach of havenly's icon and splash scripts.

---

## Brand marks

`assets/brand/google-g.svg` is Google's "G" logo, a Google trademark, used only on the "Continue with Google" button
as Google's sign-in branding guidelines allow. It is not licensed for any other use.
