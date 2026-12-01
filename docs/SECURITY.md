# Security & privacy

## Current posture (local-only release)
- All data is in the app sandbox's SQLite database. No network calls are made by Opero code. No analytics or crash-reporting SDKs are installed.
- No credentials exist in the app or repository. `.env*` files are git-ignored except `.env.example` (placeholders only).
- Voice: audio is never stored by Opero; on-device recognition is requested where supported, otherwise disclosure is shown.
- Capture history (typed/spoken text) can be disabled and cleared in Privacy settings.
- Backups are plain JSON chosen by the user; the app warns they contain business/customer data.

## Threat model (STRIDE-lite)
| Threat | Example | Mitigation now | Later (cloud) |
|---|---|---|---|
| Device theft / lost phone | Someone opens the app | OS device encryption + passcode; app data sandboxed | Optional app lock (biometrics); remote sign-out |
| Data loss | Phone lost without backup | Prominent backup screen + warnings | Optional encrypted cloud backup |
| Malicious backup file | Crafted JSON on restore | Zod schema validation, column allowlist, FK check, single transaction, newer-schema rejection | Same |
| Prompt injection | Note text says "delete all customers" | Parser treats text as data; allowlisted actions only; no delete/send/mark-paid actions; preview + confirm | Same for server provider; strict JSON schema; per-user quotas |
| Tampered proposals | Unknown action/fields injected | Strict Zod schema rejects unknown actions/keys; action cap 5; item cap 20 | Server re-validates |
| Duplicate writes | Double tap / retry | Idempotency key unique index + in-transaction re-check | Same server-side |
| Cross-tenant access | Bug links records across workspaces | Composite FKs; repository workspace checks; tests | Postgres RLS on every table + cross-user tests |
| Financial tampering | Editing issued invoice | Immutable after issue; void/reissue; activity log | Server-enforced status transitions |
| Secret leakage | API key in client | None used; only `EXPO_PUBLIC_*` reach clients and must be public by design | Provider keys in Edge Function secrets only |
| PII in logs/analytics | Names in events | No analytics; no logging of content | Event schema without PII; redaction |

## Dependency scanning
CI runs `npm audit --omit=dev --audit-level=high` (passes). As of 1 Dec 2026 there are 20 *moderate* advisories in transitive dependencies of the Expo/React Native toolchain; no high or critical. Review monthly and on each SDK upgrade.

## Incident & recovery checklist
1. Identify scope (app version, affected feature). 2. If data corruption: instruct users to export a backup before updating; ship a migration fix (never edit shipped migrations). 3. Test restore of a real backup on iOS and Android before release. 4. Document in CHANGELOG and notify users in release notes.

## Before cloud features ship
RLS on every tenant table and private bucket; explicit cross-user tests; signed URLs with short expiry; rate limits; webhook signature verification; account deletion with cascade + storage cleanup; DPA review with every processor; privacy policy update.
