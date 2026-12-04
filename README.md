# Blinger

**Different roots. Real connections.** An original dating app for iOS and Android celebrating Black and redheaded
communities and welcoming respectful adults of all backgrounds. Expo SDK 58, TypeScript, Expo Router.

> Phase 1 preview: every profile is a clearly labelled **fictional** fixture and no data leaves the device.
> The backend (`../../api-blinger`, Node.js + Express + MongoDB) is not built yet.

## Run it

```bash
npm install
cp .env.example .env.local   # defaults work; edit only to use the API or Google sign-in
npm start                    # then press a (Android), i (iOS) or w (web)
```

- **Expo Go** runs everything except Google Sign-In (its native module is not in Expo Go; the button hides itself).
- **Development build** for Google Sign-In and the full native experience:
  `npx expo run:android` / `npx expo run:ios`, or `npx eas-cli@latest build --profile development`.
- Tap **Explore demo profiles** to start a local demo session.

## Checks

```bash
npm run typecheck && npm run lint && npm test && npm run doctor
```

## Layout

```
src/app/            routes only (welcome, (tabs)/discover|matches|profile, safety/[profileId])
src/features/       auth, discovery, profile, safety
src/api/            BlingerApi contract, mock (fixtures) and HTTP implementations
src/theme/          Copper & Cream tokens + twrnc `tw`
src/components/     ui primitives, brand, Dynamic Island banner
src/lib/            query client, notifications
prompts/            feature plans (see prompts/AGENTS.md)
scripts/            brand asset generator
```

## Agent tooling

- `AGENTS.md`: product rules, decisions and workflow for coding agents.
- Argent MCP (`.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json`) drives simulators/emulators; skills in `.claude/skills` and `.agents/skills`.

## Licences

See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) and [`assets/ATTRIBUTIONS.md`](assets/ATTRIBUTIONS.md).
The `LICENSE` file is the Expo template's MIT licence, kept as required; Blinger's own licence is still to be chosen.
