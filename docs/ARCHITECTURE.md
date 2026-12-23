# Architecture

## Overview
Single Expo app, local-first. No backend in this release.

```
UI (src/app routes, src/components)
  │  useLiveQuery(query, tables)  ◄── emitChange(tables)
  ▼
Feature services & repositories (src/features/*)
  │  Db interface: exec / run / get / all / transaction
  ▼
expo-sqlite (device)          node:sqlite (tests)
```

- **Routing:** Expo Router, `src/app`. Root stack → `onboarding/*`, `(tabs)` (Today, Customers, Documents, More + custom TabBar with a central Capture button), and stack/modal screens (capture, customers/*, tasks/*, documents/*, email, search, history, settings/*).
- **Providers:** `DatabaseProvider` (open + migrate) → `WorkspaceProvider` (live workspace + settings) → `ThemeProvider` (system/light/dark) → navigation theme.
- **State:** SQLite is the source of truth. Repositories emit table-change events; `useLiveQuery` re-runs affected queries. No server-state cache is needed until cloud sync exists (TanStack Query is deferred — see DECISIONS D-005).
- **Validation:** Zod schemas at every repository boundary and for assistant proposals/backups.

## Data model (SQLite, `src/db/schema.ts`)
`workspaces`, `customers`, `customer_notes`, `documents`, `document_items`, `payment_records`, `document_counters`, `tasks`, `activity_events`, `assistant_requests`, `app_settings`.

- TEXT UUID keys generated on the client (sync-ready).
- `workspace_id` on all tenant rows; composite FKs `(workspace_id, x_id)` make cross-workspace links impossible at the schema level.
- Money INTEGER minor units; quantity INTEGER thousandths; tax/discount rates INTEGER basis points.
- Instants UTC ISO; document dates local `YYYY-MM-DD`.
- Unique `(workspace_id, type, number)`; partial unique index makes each quote convert to at most one invoice; `assistant_requests.idempotency_key` is unique.
- Migrations are append-only, transactional, tracked with `PRAGMA user_version`.

## Document lifecycle
- **Invoice:** draft → issued → sent (manual) → partially paid / paid (derived from payments); **overdue** derived from due date + balance; void (confirmation, only with no payments).
- **Quote:** draft → issued → sent → accepted / declined; **expired** derived from valid-until; convert once → linked invoice draft.
- Issuing (one transaction): validate customer + items, recompute totals, snapshot business & customer JSON, take next number from `document_counters`, lock. Issued rows are never edited.

## Assistant pipeline (`src/features/assistant`)
capture (text or native speech) → normalise → `parseInstruction` (deterministic, offline) or optional provider via `parseWithProviders` (timeout + schema validation + fallback) → `validateProposal` (versioned allowlist) → `resolveProposal` (match names; propose new customers; flag ambiguity) → editable preview → `confirmProposal` (single transaction, idempotency key) → receipt → optional `undoCapture`.

Allowlisted actions: `create_customer`, `create_task`, `create_quote_draft`, `create_invoice_draft`, `create_note`, `draft_email`, `search_records`. Model/parser output is data, never SQL or tool calls.

## Reminders
`expo-notifications` local DATE triggers, scheduled after commit; notification ids stored on tasks; cancelled on edit/complete/delete; `reconcileReminders` on launch re-creates missing ones (after restore) and removes orphans. Tapping opens `/tasks/[id]`. Delivery is best-effort and documented as such.

## PDF
`renderDocumentHtml` (pure, tested) → `expo-print` → share sheet via `expo-sharing`. Header row repeats per page, rows never split, totals are the frozen snapshot for issued docs. Works offline.

## Voice
`expo-speech-recognition` (native; dev/production builds only). Requests on-device recognition when supported; otherwise discloses that the OS speech service may process audio. Falls back to typing in Expo Go or on unsupported devices.

## Future cloud (not implemented; requires approval; plan in docs/ACCOUNTS_SYNC_PLAN.md)
Supabase Auth + Postgres with RLS on every tenant table, private Storage, Edge Functions for assistant parsing (server-held keys, quotas, kill switch), RevenueCat webhooks, and a durable local `sync_operations` queue with pending/synced/conflict states. The client-generated UUIDs and `workspace_id` columns are already in place for this. See `docs/API.md`.
