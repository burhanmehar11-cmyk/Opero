# Plan: optional account, cloud backup and sync (after launch)

Status: **planned, not started.** Scheduled for after the Google Play launch (founder, 23 Dec 2026). Decision D-045.
Nothing here may be built, deployed or paid for until the founder approves each step marked **Approval**.

## Goal
Let a user who wants it keep their Opero data safe in the cloud and use it on a second phone, by signing in with
**Google** or **email**. Everyone else keeps using Opero exactly as today.

## Rules this plan must keep
- **The account stays optional (D-003).** The app never asks for sign-in to start, quote, invoice or send. No sign-in gate, no nagging.
  Settings → *Back up and sync* is the entry point; onboarding may show it once with *Not now* as an equal choice.
- **Local-first.** SQLite stays the source of truth. Offline work is never blocked; changes upload when back online.
- **No fake states (rule 8).** "Backed up" or "Synced" is shown only after the server confirmed it, with the time.
- **Private cost data.** `document_items.cost_minor` is the user's own data and syncs with it, but it still never reaches
  the PDF, Send, CSV or AI (D-043). See open question 4.
- **Issued documents stay immutable** and numbers stay unique across devices (see "Document numbers").
- **No secrets in the app.** Only the Supabase URL and anon key (public by design) go in `EXPO_PUBLIC_*`.
  The service-role key lives only in an EAS server secret.

## Building blocks
| Part | Choice | Why |
|---|---|---|
| Accounts | Supabase Auth | Free tier, email and Google built in, Postgres row-level security (already planned in ARCHITECTURE.md) |
| Google sign-in | `@react-native-google-signin/google-signin` (free edition) → `supabase.auth.signInWithIdToken` | Native Google account picker on Android; needs a native build |
| Email sign-in | 6-digit code by email (Supabase OTP), no password | Nothing to forget or leak; one screen. Password option is open question 1 |
| Session storage | `expo-secure-store` (already installed) | Tokens never in SQLite or AsyncStorage |
| Cloud data | Supabase Postgres, one row per record, RLS by user and workspace | Client UUIDs and `workspace_id` already exist on every table |
| Account deletion | `server/ai` endpoint using the service-role key + web page `operopro.app/delete-account` | Google Play requires deletion in the app **and** on the web |
| Login screen | RN Animated + `react-native-svg` wave header, as in the reference video | Motion rule: no Reanimated (keeps the native fingerprint small) |

## Phases

### Phase 1: account + encrypted cloud backup (one phone at a time)
The smallest useful step: "lost my phone, got everything back".
1. Login screen (Welcome back / Create something new), Continue with Google, Continue with email (code).
2. *Back up now* uploads the existing backup file (`features/backup/backup.ts`, format v1) to private Supabase Storage,
   **encrypted on the phone** before upload. Automatic daily backup when on Wi-Fi.
3. *Restore from cloud* on a new phone: sign in → see the latest backup's date and counts → restore (same validated,
   one-transaction restore as file backups).
4. Settings: account email, last backup time, Sign out, Delete account (deletes the cloud copy; local data stays).
5. Privacy policy, Terms and Play **Data safety** form updated before release.

Ships as **v8** (new native build because of Google sign-in), together with the foldable and tablet layouts in `docs/LARGE_SCREENS_PLAN.md` (D-046). Reuses tested backup code, so risk is low.

### Phase 2: live sync between two phones
1. Local `sync_operations` queue (new migration): each write records table, row id, and a change counter.
2. Push queued changes, pull remote changes since the last cursor; last writer wins **per row** for editable records.
3. Issued documents, payments and activity are append-only, so they never conflict.
4. Status in Settings: *Synced 2 min ago*, *3 changes waiting (offline)*, or a clear error. Never a fake "synced".
5. Tests: merge rules, offline queue, two-device numbering, restore after sign-out, deleted-account cleanup.

## Document numbers across devices (main design risk)
Today `issueDocument` assigns the next number from `document_counters` in a local transaction. With two phones
offline, both could issue `INV-0005`. Options:
- **A. Reserve number blocks from the server** (each device holds e.g. the next 20 numbers; refills online). Gap-free per device, small gaps overall.
- **B. Issue requires a server call** when sync is on. Simple and gap-free, but issuing needs internet.
- **C. Device suffix** (`INV-0005-B`). Never collides, but looks odd on invoices.
Recommendation: **A**, falling back to B only if the device has run out of reserved numbers. Some countries require
sequential invoice numbers, so this needs checking per market before Phase 2.

## Costs (check current limits before starting)
- Supabase free plan: enough for launch-size usage, but free projects **pause after a period of inactivity** and have
  no automatic backups. Moving to the paid plan (about US$25 a month at the time of writing) is likely once real users depend on it. **Approval.**
- Google Cloud OAuth client for Google sign-in: free.
- EAS: one extra native build (v8) on the current plan.

## Founder approvals needed
1. Create the Supabase project (region, free plan) and the Google OAuth clients. **Approval.**
2. Add the service-role key as an EAS secret and deploy the delete-account endpoint. **Approval.**
3. Build and submit v8 to Play. **Approval.**
4. Moving to a paid Supabase plan. **Approval.**

## Open questions for the founder
1. Email sign-in: code only (recommended), or also password like the reference video?
2. Is cloud backup/sync **Pro**, or is Phase 1 backup free and Phase 2 sync Pro? (Recommendation: backup free, sync Pro.)
3. End-to-end encryption for Phase 2 as well? It protects customer data even from us, but makes web access and support harder.
4. Should line costs (profit data) sync, or stay on the phone only?
5. Which countries first, for the invoice-number rules above?

## Setup steps the founder does (no secrets in chat)
- Supabase dashboard: create project, enable Email (OTP) and Google providers, paste the Google web client ID.
- Google Cloud Console: OAuth consent screen; Android OAuth client with the **Play app signing** SHA-1 and the upload key SHA-1
  (Play Console → Test and release → App integrity); web client ID for Supabase.
- expo.dev: add `SUPABASE_SERVICE_ROLE_KEY` as a **Secret** variable for the server; public `EXPO_PUBLIC_SUPABASE_URL` and
  `EXPO_PUBLIC_SUPABASE_ANON_KEY` for the app.
