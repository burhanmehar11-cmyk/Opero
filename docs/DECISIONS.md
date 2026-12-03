# Decisions & assumptions

| ID | Decision | Why |
|---|---|---|
| D-001 | Expo SDK 58, RN 0.88, React 19.3, TS 6 (versions installed by `create-expo-app@latest` on 1 Dec 2026) | Latest stable, mutually compatible set |
| D-002 | Routes in `src/app` (current Expo default) instead of `app/` from the brief | Matches SDK 58 template and Expo guidance; same behaviour |
| D-003 | Local-first SQLite as source of truth; no account required | Brief §16; offline P0 requirement |
| D-004 | Custom JS bottom tabs with central Capture button (not NativeTabs) | NativeTabs can't host a raised center action; consistent brand across platforms |
| D-005 | No TanStack Query yet; table-change bus + `useLiveQuery` | No server state exists; avoids an unneeded dependency. Revisit with cloud sync |
| D-006 | React Hook Form deferred; simple controlled forms + Zod at repository boundary | Forms are small; validation lives where data is written |
| D-007 | Money: integer minor units, ISO-4217 exponents table; line = qty×price rounded half away from zero; discount allocated by largest remainder; tax per line on discounted amount | Deterministic, exact, auditable |
| D-008 | Quantities in thousandths, rates in basis points | Exact decimals without floats |
| D-009 | Document dates stored as local `YYYY-MM-DD`; instants as UTC | Invoices are due on a calendar date regardless of travel |
| D-010 | "Friday" = next Friday after today; "next Friday" = Friday of next Mon–Sun week; date-only → 09:00; "at 3" → 15:00 | Common usage; always shown explicitly in preview for correction |
| D-011 | Deterministic rules parser is the default assistant; AI provider adapter exists but is not configured | Zero paid APIs; no confidential data to third parties without consent |
| D-012 | Voice via `expo-speech-recognition` with on-device preference; not available in Expo Go | Maintained module aligned with SDK 58; native only |
| D-013 | Plan limits implemented but `ENFORCE_LIMITS=false` until in-app purchases are approved and live | Don't lock users behind a purchase they can't make |
| D-014 | Snapshots (business/customer JSON) frozen at issue | Later profile edits never change issued documents |
| D-015 | Quote → invoice conversion once (unique index); duplicate for more copies | Prevents accidental double billing |
| D-016 | Overpayment rejected | Simpler, safer bookkeeping; credit notes are future scope |
| D-017 | Typography: Fraunces (display) + Inter (UI), both SIL OFL | Premium feel; commercially licensed; tabular numerals |
| D-018 | Android package and iOS bundle id `app.operopro` (reverse of the owned domain operopro.app), chosen 2 Dec 2026 | Permanent once uploaded to Google Play |
| D-019 | Repository `burhanmehar11-cmyk/Opero` already existed (public, empty). GitHub names are case-insensitive, so a separate `opero` repo can't coexist. On 1 Dec 2026 the founder chose to keep it **public** and push there | Founder decision; can be made private any time in GitHub settings |
| D-021 | EAS project `@burhanjaved/opero` (id `d4bddd01-…`); EAS Update with `runtimeVersion.policy = sdkVersion` (`exposdk:58.0.0`) so previews open in Expo Go. `platforms` limited to iOS/Android | Lets the founder test on a phone without a computer. **Switch to `appVersion`/`fingerprint` before the first store or development build** |
| D-022 | Adopt the premium guide's "working ledger" UI: palette roles, Instrument Sans/Serif, 34/26/17/15/13 scale, ledger rows; logo/wordmark kept (approved branding) | Founder's premium build guide, 2 Dec 2026 |
| D-023 | Five-tab bar with Capture as a modal action that returns to the origin tab | Guide §3 interaction |
| D-024 | Payment corrections are linked reversal rows (kind='reversal', reverses_id unique) with a required reason; payments are never deleted; voiding requires net paid = 0 | Guide §5 audit trail |
| D-025 | Usage ledger `usage_events`: one row per document on first issue, keyed by calendar month in the business time zone; voids keep their row | Guide §6 quota decisions. Trade-off: device-only counts can be reset by reinstalling without backup or changing the device clock; server reconciliation required before paid cloud features |
| D-026 | Repeat requests are no-ops: issue returns the existing number, convert reopens the linked invoice, payments use a form-generated id | Double taps and retries must never duplicate financial records |
| D-027 | Store adapter returns "unavailable" until RevenueCat + store products are approved; purchase button disabled, no fake prices; Restore/Manage open real store pages | Guide §6 "enable purchase only with a real product and price" |
| D-028 | In-app PDF preview renders the same HTML in a WebView (white paper in both themes); paper size A4 or US Letter (US-style locales default to Letter) | Preview must match the shared PDF exactly |
| D-029 | Generic follow-ups ("…and remind me Friday to follow up") attach to the quote/invoice drafted in the same sentence and its customer | Guide §1 first demo |
| D-030 | Releases flow GitHub → EAS Workflows → Google Play: a push to `main` runs checks, then either publishes an OTA update to the `production` channel (JS-only) or builds and submits a new `.aab` (native change). Runtime version uses the **fingerprint** policy for builds; Expo Go previews keep `sdkVersion` via `APP_VARIANT=expo-go` in `app.config.ts` | Founder asked for changes to go live quickly (2 Dec 2026). Fingerprint stops JS that needs new native code reaching old binaries. Trade-off: builds made before this (runtime `exposdk:58.0.0`) don't receive production OTA updates; the first `main` run builds versionCode 3. Native-change builds use EAS build credits; Play submissions land on the internal track as drafts |
| D-031 | Phase A money features: payment link (https only) copied to each document at creation and printed with an offline QR (`qrcode-generator`); deposits as % or fixed amount frozen on issue and carried quote → invoice; chase list derived from documents + `reminder.drafted` activity (no new table); recurring invoices create **drafts** (never issued automatically) idempotently per run date; expenses + cash-basis reports per currency; CSV with formula-injection protection | Founder: "simple invoice maker won't generate income" (3 Dec 2026); follow-through on getting paid is the gap competitors leave. Migration 3 |
| D-032 | AI provider is Gemini (Flash) behind Opero's own endpoint, never a key in the app. First built as a Firebase Cloud Function; founder then said "we don't need firebase" (3 Dec 2026), so it is an API-only Expo project on **EAS Hosting** (`server/ai`, `POST /api/assist`), deployed under the existing `opero` Expo project so it uses the key the founder added there | Uses the Expo account we already have; no Firebase setup. Trade-off: no accounts or database, so no per-user quota — the hard cap is the key's Google Cloud quota; best-effort per-IP limit; `AI_ENABLED` kill switch; model id is an env var with no default |
| D-033 | The model returns a **plan** (facts copied from the user's words), not a proposal. The app converts it with deterministic code, checks every price/quantity/currency/name/email/phone/date against the original text, drops what isn't there, and resolves customers locally | Product rule 3 (never invent facts) and rule 2 (allowlisted actions only). The server never receives the customer list |
| D-035 | Gemini **free tier** (founder decision, 3 Dec 2026: "forget billing, just free tier"), using Flash-Lite (`gemini-3.5-flash-lite`, fallbacks `gemini-3.1-flash-lite`, `gemini-flash-lite-latest`) because the newest Flash model returned 429/503 on the free tier | No cost. Trade-offs, disclosed in the consent dialog, privacy policy §5a and Data safety: Google may use the text to improve its products and humans may review it; capacity is limited and the endpoint can be busy (app falls back offline) |
| D-034 | Opero AI is off by default, needs an explicit switch with a consent dialog, and is hidden ("not available") unless the build has `EXPO_PUBLIC_AI_ENDPOINT`. Any failure falls back to the offline parser with the reason shown | Rule 1 (local-first) and rule 8 (don't simulate). Play Data safety + privacy policy must be updated before production gets the variables |
| D-020 | Development on branch `claude/determined-keller-9gtzvd` (session branch) | Session constraint; feature-branch + PR workflow documented for later |

## Assumptions
- English UI first; formatting localised via `Intl` for currency/dates.
- Single device, single workspace per install in MVP.
- Founder supplies developer accounts, legal entity details, support/privacy URLs and production credentials.
