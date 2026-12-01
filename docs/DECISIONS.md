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
| D-018 | Placeholder bundle id `com.opero.app` | Must be verified before store registration |
| D-019 | Repository `burhanmehar11-cmyk/Opero` already existed (public, empty). GitHub names are case-insensitive, so a separate `opero` repo can't coexist. On 1 Dec 2026 the founder chose to keep it **public** and push there | Founder decision; can be made private any time in GitHub settings |
| D-021 | EAS project `@burhanjaved/opero` (id `d4bddd01-…`); EAS Update with `runtimeVersion.policy = sdkVersion` (`exposdk:58.0.0`) so previews open in Expo Go. `platforms` limited to iOS/Android | Lets the founder test on a phone without a computer. **Switch to `appVersion`/`fingerprint` before the first store or development build** |
| D-020 | Development on branch `claude/determined-keller-9gtzvd` (session branch) | Session constraint; feature-branch + PR workflow documented for later |

## Assumptions
- English UI first; formatting localised via `Intl` for currency/dates.
- Single device, single workspace per install in MVP.
- Founder supplies developer accounts, legal entity details, support/privacy URLs and production credentials.
