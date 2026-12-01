# Opero

**Your business, handled.** Opero is a voice-first business assistant for freelancers, consultants and solo service-business owners. Say or type what you need — *“Quote Sarah $750 for branding and remind me Friday at 10”* — review the preview, and confirm. Opero turns it into customers, tasks, reminders, quotes, invoices and email drafts.

- **Local-first.** Everything is stored in SQLite on the device. No account, no server, works offline.
- **Human approval.** Nothing is created, sent or changed until you confirm. Opero never sends email or collects payments.
- **No paid APIs.** Capture uses an on-device deterministic parser; voice uses native OS speech recognition.

Built with Expo SDK 58 · React Native 0.88 · React 19.3 · TypeScript 6 · Expo Router · Expo SQLite.

## Quick start

Requirements: Node 20.19+ (22 LTS recommended), npm, and the Expo Go app or an iOS Simulator / Android emulator.

```bash
npm install
```

```bash
npm start
```

Scan the QR code with Expo Go (Android) or the Camera app (iOS). Everything except **voice capture** works in Expo Go. Voice needs a development build (see below).

On first launch choose **Set up my business**, or **Explore with sample data** for a clearly-labelled demo workspace.

## Preview on your phone (no computer needed)

The latest preview is published with EAS Update to the `preview` branch of `@burhanjaved/opero`. Install **Expo Go**, sign in with the same Expo account, open the **opero** project and choose the `preview` branch — or open the update from the EAS dashboard. To publish a new preview after changes:

```bash
npx eas-cli@latest update --branch preview --message "describe the change"
```

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Start the Metro dev server |
| `npm run ios` / `npm run android` | Start and open a simulator/emulator |
| `npm run lint` | ESLint (Expo config + React Compiler rules) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Jest: unit, SQLite integration and screen tests |
| `npm run check` | Lint + typecheck + tests (what CI runs) |
| `npm run brand` | Regenerate all logo, icon, splash and store graphics from code |

Tests run real SQL against Node's built-in SQLite (`node:sqlite`), so repository tests exercise the actual schema, constraints and transactions.

## Development builds (voice, production parity)

`expo-speech-recognition` is a native module that Expo Go does not include. To test voice:

```bash
npx eas-cli@latest build --profile development --platform ios
```

EAS profiles live in `eas.json` (`development`, `development-device`, `preview`, `production`). **EAS builds can use paid build credits — the founder must approve before any cloud build.** A local alternative with Xcode/Android Studio installed:

```bash
npx expo run:ios
```

## Project structure

```
src/app/            Expo Router routes only (tabs, modals, settings)
src/components/     Design-system components (Button, Card, TextField, TabBar…)
src/features/       Domain logic per feature — repositories, services, tests
  assistant/        Parser, schema, resolver, confirmation, provider adapter
  customers/ tasks/ documents/ billing/ backup/ search/ notifications/ voice/ workspace/
src/db/             SQLite schema, migrations, client, change events
src/lib/            Money, dates, ids, validation, errors
src/theme/          Color roles, tokens, theme provider, contrast checks
assets/brand/       Logo SVG masters, PNG exports, palette.json
scripts/brand/      Brand asset generator
docs/               Product, brand, architecture, security, costs, decisions, release, progress
```

## Data, backup and privacy

Data stays on the device. Users export a versioned JSON backup from **More → Backup & restore** and can restore it after validation. **Losing the phone without a backup loses the data** — the app says so. **More → Privacy & data** erases everything.

Environment variables: copy `.env.example` to `.env.local`. None are required today; cloud and billing keys are placeholders for later, founder-approved phases. Never commit secrets.

## Documentation

- [ROADMAP.md](ROADMAP.md) · [CHANGELOG.md](CHANGELOG.md) · [CLAUDE.md](CLAUDE.md) (contributor/agent conventions)
- [docs/PRODUCT.md](docs/PRODUCT.md) — competitor research, requirements, pricing hypotheses
- [docs/BRAND.md](docs/BRAND.md) — identity, logo usage, color, typography, voice
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/API.md](docs/API.md) · [docs/SECURITY.md](docs/SECURITY.md)
- [docs/COSTS.md](docs/COSTS.md) · [docs/DECISIONS.md](docs/DECISIONS.md) · [docs/RELEASE.md](docs/RELEASE.md)
- [docs/PROGRESS.md](docs/PROGRESS.md) — F01–F15 traceability and test results
