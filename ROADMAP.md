# Roadmap

## ✅ Phase 0–2 — Foundation & business core (done)
Brand identity, design system, local SQLite data layer, onboarding, Today, customers, tasks/reminders, quotes, invoices, payments, PDFs, email drafts, search, backup/restore, privacy controls.

## ✅ Phase 3 — Assistant core (done)
Offline deterministic parser, editable previews, ambiguity handling, atomic idempotent confirmation, undo, history, provider adapter with fallback, native speech integration.

## Next — needs a device (no approval needed)
- Run on iOS Simulator / Expo Go; fix device-only issues
- Development build for voice; Maestro E2E for onboarding, capture, quote → PDF, reminders
- Accessibility and dark-mode device pass; real screenshots for stores

## Phase 4 — Monetization & polish (needs founder approval)
- RevenueCat + App Store/Play products, paywall, restore purchases, manage subscription; then enable `ENFORCE_LIMITS`
- Privacy-safe analytics (events without PII), opt-in where required
- App lock (biometrics), CSV export

## Phase 1b — Optional cloud (needs approval)
Supabase Auth, Postgres with RLS + cross-user tests, encrypted cloud backup, multi-device sync queue with explicit conflict resolution, account deletion.

## P1
Recurring tasks, invoice templates, quote acceptance via secure link, richer search, additional languages, optional AI parsing via server-side provider with quotas and consent, email/calendar integrations with explicit OAuth.

## P2 (validate first)
Teams, payment collection, WhatsApp, automated outbound communication, live conversational voice, industry-specific assistants.
