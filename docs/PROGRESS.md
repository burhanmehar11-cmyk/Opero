# Progress & requirements traceability

_Last updated: 2 Dec 2026 — v0.2.0, premium ledger UI (premium build guide)._

## Checkpoint
- **Phase:** 0–3 complete for the local workflow; 4A (commercial) blocked on store/RevenueCat approval; 4B partially done; 5 not started.
- **Working journey:** fresh workspace → Capture “Quote Sarah Malik USD 750 for brand identity design and remind me Friday at 10 AM to follow up” → review (customer + quote + follow-up, or quote + follow-up for a known customer) → create → issue Q-0001 → preview PDF → accept → invoice → record USD 250 → USD 500 due on invoice, Today and customer → record USD 500 → paid.
- **Evidence:** `src/features/assistant/demo-flow.test.ts` runs that journey on the real SQLite schema with a fixed clock (Wed 2 Dec 2026, America/New_York) and asserts the reminder is **Fri, Dec 4, 2026, 10:00 AM** Eastern; `src/test/screens.test.tsx` renders the screens over the same data.
- **Not yet observed on a device** — see “Untested” below.

## Commands run (2 Dec 2026)
| Command | Result |
|---|---|
| `npx jest --ci` | 15 suites, **164 tests passed** |
| `npx tsc --noEmit` | clean |
| `npx eslint src` | clean |
| `npx expo export --platform ios --platform android` | both Hermes bundles built (4.4 MB each) |
| `eas update --branch preview` (v0.1) | published; founder opened it in Expo Go |

## Android builds (EAS, 2 Dec 2026)
| Profile | Build | Result | Artifact |
|---|---|---|---|
| preview (APK, versionCode 1, channel `preview`) | 954708d3-db99-4807-b98d-eacc3c88508b | ✅ finished | installable APK |
| production (AAB, versionCode 2, channel `production`) | 543cf21c-4a69-4e47-b492-4bb6a57ada45 | ✅ finished | `.aab` for Play Console internal testing |
Package `app.operopro`; upload keystore generated and held by EAS. Not yet installed on a physical device.

## Release automation (2 Dec 2026)
- `.eas/workflows/deploy-to-production.yml` and `preview.yml` validated with `eas workflow:validate`.
- Runtime policy switched to fingerprint for builds (`app.config.ts`); `APP_VARIANT=expo-go eas update --branch preview` published group `e240228f-2374-4675-a981-5c37b20468f4` on runtime `exposdk:58.0.0` (Expo Go path confirmed).
- Not yet run end to end: needs the GitHub repo linked in the Expo project and a Play service-account key in EAS. Builds 954708d3 / 543cf21c (runtime `exposdk:58.0.0`) won't receive production OTA updates; the first `main` run builds versionCode 3.

## F01–F15
✅ implemented & tested · 🟡 implemented, device check pending · ⛔ blocked · ⏸ deferred

| ID | Status | Implementation | Evidence | Gap |
|---|---|---|---|---|
| F01 Onboarding | ✅ | `app/onboarding/*` | Setup saves a draft and resumes; creating twice reuses the workspace | Airplane-mode device run |
| F02 Today | ✅ | `app/(tabs)/index.tsx` | Screen test: USD 1,050.00 computed, next follow-up hero; repo tests: currencies never summed | — |
| F03 Capture | 🟡 | `app/capture.tsx`, `screens/capture/action-card.tsx`, `features/assistant/*` | Demo test (known/unknown customer, retry writes once, two Sarahs ask which); screen test: typed → review (3 actions) → create; cancel writes nothing | Real-device speech |
| F04 Customers | ✅ | `app/(tabs)/customers.tsx`, `app/customers/*` | Archive/delete-guard tests; snapshot test keeps original name on issued docs; customer page test | — |
| F05 Tasks | 🟡 | `app/tasks/*`, `features/notifications` | Snooze/complete/notification-id tests; DST date tests | Notification tap + delivery on device |
| F06 Quotes | ✅ | `app/documents/[id].tsx` | Issue once (same number on repeat), convert once (repeat reopens), accept/decline/void tests | — |
| F07 Invoices | ✅ | `app/documents/[id].tsx`, `payment.tsx` | Partial/full payment, overpayment rejected, double-tap payment recorded once, reversal with reason, void blocked until reversed | — |
| F08 PDF | 🟡 | `features/documents/pdf-html.ts`, `pdf.ts`, `app/documents/preview.tsx` | 48-line invoice rendered to 4 A4 pages in Chromium; A4/Letter; draft watermark | expo-print on device. Page numbers now stamped with pdf-lib (“Invoice INV-0042 - Page 3 of 4”), verified on a 4-page Chromium PDF |
| F09 Follow-ups | ✅ | `app/email.tsx` | Reminder uses actual remaining balance; copy/share; no sending | — |
| F10 Memory | ✅ | `app/search.tsx`, `features/search` | Results link to real records; capture search preview | — |
| F11 Settings | ✅ | `app/settings/*` | Business, documents & numbering, region, appearance, reminders, capture, billing, data, privacy, help, legal, about; defaults never change issued snapshots (test) | — |
| F12 Backup | ✅ | `features/backup`, `app/settings/data.tsx` | Round-trip preserves IDs/amounts/statuses/links; invalid/newer backups rejected without changes; dry-run preview before replace | Restore on a fresh physical install |
| F13 Paywall | ⛔ | `features/billing/*`, `app/paywall.tsx`, `app/settings/billing.tsx` | Usage ledger counts once per issue; paywall disables purchase without a real store price (test) | Needs RevenueCat, App Store/Play products, dev build and founder approval |
| F14 Privacy | ✅ | `app/settings/privacy.tsx`, `capture.tsx` | Mic explained at Record; typing always available; erase-all test | No cloud account exists |
| F15 Offline | 🟡 | Entire app is local | All tests run with no network | Airplane-mode device walkthrough |

## Untested / founder input needed
- **Device evidence** (small-phone screenshots in both themes, VoiceOver/TalkBack order, largest text, Reduce Motion): needs a device or an EAS cloud simulator session (billed — approval needed).
- **Voice, notifications, share sheet, image/document pickers**: native behaviour; voice needs a development build (EAS build credits — approval needed).
- **Purchases**: founder chose Paddle — see docs/BILLING.md (US link-out via Paddle + native IAP elsewhere, RevenueCat as entitlement source). Needs Paddle/RevenueCat/store accounts and approval.
- **Name/trademark clearance and bundle id** before store registration.

## Next slice
1. Device pass on the published preview (founder), then fix findings.
2. With approval: development build → voice + notification deep-link checks; Maestro flows for the first demo.
3. With approval: RevenueCat sandbox integration behind the existing store adapter; enable limits.
