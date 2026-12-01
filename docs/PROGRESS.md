# Progress & requirements traceability

_Last updated: 1 Dec 2026 — end of Phase 2 / assistant core._

## Phase status
| Phase | Status | Gate |
|---|---|---|
| 0 Discovery | ✅ Done | Competitor matrix, brand, architecture, decisions, costs |
| 1 Foundation | ✅ Done (local) | App bundles for iOS & Android; workspace isolation tests pass. **Not yet run on a simulator/device** (no simulator in the build environment). Cloud auth not started (needs approval) |
| 2 Business core | ✅ Done | End-to-end manual workflow tested without AI or network (integration + screen tests) |
| 3 Assistant | ✅ Core done | Deterministic parser, preview, atomic idempotent confirm, undo, history, provider fallback. Native speech integrated but **untested on device** |
| 4 Monetization & polish | 🟡 Partial | Plan model + usage UI; purchases not implemented (needs RevenueCat + store accounts + approval). Analytics not implemented |
| 5 Release | ⬜ Not started | Needs developer accounts, device testing, approval |

## F01–F15
Legend: ✅ implemented & tested · 🟡 implemented, partially tested · ⛔ blocked · ⏸ deferred

| ID | Feature | Status | Implementation | Tests |
|---|---|---|---|---|
| F01 | Onboarding without account/network | ✅ | `app/onboarding/*`, `features/workspace` | Workspace repo tests; demo workspace used by screen tests. Device run pending |
| F02 | Today with real metrics | ✅ | `app/(tabs)/index.tsx`, `receivablesByCurrency` | Currency grouping test; screen test asserts $1,050.00 computed from seed |
| F03 | Capture (text, voice, preview, confirm) | 🟡 | `app/capture.tsx`, `features/assistant`, `features/voice` | 33 parser/confirm tests; screen test: typed → preview → confirm creates quote; cancel creates nothing. Voice untested (needs dev build) |
| F04 | Customers | ✅ | `app/(tabs)/customers.tsx`, `app/customers/*` | Search/archive/delete-guard tests; screen search test |
| F05 | Tasks & reminders | 🟡 | `app/tasks/*`, `features/tasks`, `features/notifications` | Overdue/complete/snooze/notification-id tests. OS notification delivery untested on device |
| F06 | Quotes | ✅ | `app/documents/[id].tsx` | Issue/number/convert-once/accept/void tests |
| F07 | Invoices & payments | ✅ | `app/documents/*` | Partial/full payment, overpayment rejected, balance tests |
| F08 | PDF | 🟡 | `features/documents/pdf-html.ts`, `pdf.ts` | 48-line invoice rendered to a 4-page PDF in Chromium: header repeats, no clipped rows, totals correct. expo-print on device untested |
| F09 | Follow-ups & email templates | ✅ | `app/email.tsx`, `email-templates.ts` | Draft built from verified data; copy/share/open mail app; no sending |
| F10 | Memory / search | ✅ | `app/search.tsx`, `features/search` | Search via repo + capture search preview; links to real records only |
| F11 | Settings | ✅ | `app/settings/*`, `(tabs)/more.tsx` | Snapshot test: workspace edits don't change issued docs |
| F12 | Backup & restore | ✅ | `features/backup`, `app/settings/backup.tsx` | Round-trip preserves IDs/amounts/statuses/links; invalid backup rejected without changes |
| F13 | Paywall | ⛔ | `features/billing/plans.ts`, `app/settings/plan.tsx` | Limit logic tested. Purchases blocked on RevenueCat + store accounts + approval |
| F14 | Privacy | ✅ | `app/settings/privacy.tsx` | Erase-all test; history toggle test. No cloud account exists |
| F15 | Offline | 🟡 | Entire app is local | All tests run without network. Airplane-mode device run pending |

## Commands run (1 Dec 2026)
- `npx jest --ci` → **12 suites, 132 tests passed**
- `npx tsc --noEmit` → clean · `npx eslint src` → clean
- `npx expo export --platform ios` / `android` → both bundles built (4.3 MB Hermes bytecode each)
- `expo-doctor` → 18/20; the 2 failures need the Expo API, which this environment can't reach
- GitHub Actions CI on `claude/determined-keller-9gtzvd` → **passing** (lint, typecheck, tests, audit, iOS + Android bundle)

## Not yet tested / known gaps
- Running on a real iOS/Android device or simulator (none available here). Recommended next step: Expo Go for everything except voice; a development build for voice.
- Voice recognition, local notification delivery, expo-print/share sheet, image picker, document picker — native behaviours.
- Small/large screens, Dynamic Type extremes, screen readers, dark mode on device.
- Maestro end-to-end flows (planned once a simulator is available).
- Cloud auth/sync, subscriptions, analytics: not implemented by design (approval required).
