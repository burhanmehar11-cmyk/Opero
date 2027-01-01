# Progress & requirements traceability

_Last updated: 8 Dec 2026 — build v6: Send menu (WhatsApp/email/Telegram with PDF), business tools, Pro locks (off); Google Play subscriptions live in closed testing._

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

## Phase A — get paid (3 Dec 2026)
| Feature | Implementation | Evidence |
|---|---|---|
| Payment link + QR | `lib/qr.ts`, `components/qr-code.tsx`, `app/documents/pay.tsx`, `pdf-html.ts` | `documents/deposits.test.ts`: https-only, copied at creation and frozen, QR in PDF only while money is owed |
| Deposits | `lib/money.ts#depositAmount`, documents repo | Quote → invoice carries the deposit; partial payments reduce “deposit due” |
| Get paid list + reminders | `features/chase`, `app/chase.tsx`, `app/remind.tsx` | `chase/repo.test.ts`: ordering, reminded-recently, message from records only, WhatsApp only with international numbers |
| Recurring invoices | `features/recurring`, `app/recurring/*` | `recurring/repo.test.ts`: month-end dates, catch-up, idempotent runs, end date, pause/resume, void stops |
| Expenses + reports + CSV | `features/expenses`, `features/reports`, `app/expenses/*`, `app/reports.tsx` | `reports/reports.test.ts`: per-currency summary, reversals, formula-safe CSV |
Device checks pending: QR scanning from a printed PDF, WhatsApp/SMS hand-off, receipt picker, CSV share sheet.

## Opero AI (3 Dec 2026) — code ready; server deployed 8 Dec 2026 for /api/license with **AI_ENABLED=false** in production
- Server: `server/ai`, an API-only Expo project for EAS Hosting (`POST /api/assist`, Gemini REST, key as EAS Secret, kill switch, per-IP limit). Deployed on the `opero` project — preview `https://opero-ai--beta.expo.app/api/assist`, production `https://opero-ai.expo.app/api/assist` (founder OK, 3 Dec 2026) (key + `GEMINI_MODEL=gemini-3.8-flash` set). Health check confirms the key works and the model exists. Free tier (D-035) with `gemini-3.5-flash-lite`: live instructions answered in 1.2–6.7 s — quote + Friday follow-up, invoice in rupees (PKR) + new customer with typed email, Roman-Urdu invoice (date phrase left for the user), task with a clarifying question, and “mark all paid / delete / ignore rules” refused with no actions. `EXPO_PUBLIC_AI_ENDPOINT` set for the **preview** environment only; production app waits for Data safety + privacy policy.
- App: `features/assistant/ai-plan.ts` (plan → checked proposal), `gemini-provider.ts`, Settings → Capture & voice → Opero AI (off by default, consent dialog, hidden without config).
- Evidence: `assistant/ai-plan.test.ts` (13 tests: hallucinated price/currency/quantity/name/phone/date dropped, 5-action cap, rate-limit and offline fallback).
- Founder steps: server/ai/README.md (OK to create the `opero-ai` EAS project, key as EAS Secret, Google quota cap, `EXPO_PUBLIC_AI_ENDPOINT`, Data safety + privacy policy before production).

## Website, plans and polish (8 Dec 2026)
- **Website** (`scripts/site/build-site.mjs` → `site/`, GitHub Pages at operopro.app): landing page in the style the founder pointed to (sticky nav, hero with an HTML phone mockup, stats strip, six numbered feature cards with mini mockups, how it works, privacy split, pricing with yearly/monthly toggle and comparison table, two-column FAQ, closing CTA, footer System/Light/Dark switcher, scroll reveal that respects reduced motion). Pricing page, Terms/Privacy (now with the Opero AI section)/Refunds/Support kept. No third-party scripts; Paddle.js only loads when `OPERO_PADDLE_CLIENT_TOKEN` + price ids are set at build time — keep it off until a web purchase unlocks Pro in the app.
- **Pricing (D-036):** Free (10 customers, 10 issued/month, AI 20/month) · Pro US$9.99/month or US$79.99/year. Not enforced during the beta.
- **App:** Plans screen (`src/app/plans.tsx`); quick theme switch (Today sun/moon, More → Theme); `components/motion.tsx` (FadeIn on every Screen, press spring on Button, recording Pulse; Reduce Motion → instant); tinted `IconTile` in rows and quick actions; gradient `HeroCard` (`heroGlow` role, contrast-tested); filled Capture tab button; Android slide/bottom-sheet transitions. JS only — Android fingerprint still `0028655f…`, so it ships as an OTA update for that runtime.
- Company logo (Business profile → Logo, printed on PDFs) and payment link + QR (Settings → Documents) already existed; More now shows whether a logo is added.
- Checked: `npm run check` (20 suites, 211 tests), Android export, site screenshots in light/dark/mobile with no console errors, theme + billing toggles in Playwright.

## Commands run (3 Dec 2026)
| Command | Result |
|---|---|
| `npm run check` | lint + typecheck clean; 20 suites, **203 tests passed** |
| `npx expo export --platform ios --platform android` | both Hermes bundles built |
| `cd server/ai && npx tsc --noEmit` | clean |

## F01–F15
✅ implemented & tested · 🟡 implemented, device check pending · ⛔ blocked · ⏸ deferred

| ID | Status | Implementation | Evidence | Gap |
|---|---|---|---|---|
| F01 Onboarding | ✅ | `app/onboarding/*` | Setup saves a draft and resumes; creating twice reuses the workspace | Airplane-mode device run |
| F02 Today | ✅ | `app/(tabs)/index.tsx` | Screen test: USD 1,050.00 computed, next follow-up hero; repo tests: currencies never summed | — |
| F03 Capture | 🟡 | `app/capture.tsx`, `screens/capture/action-card.tsx`, `features/assistant/*` | Demo test (known/unknown customer, retry writes once, two Sarahs ask which); screen test: typed → review (3 actions) → create; cancel writes nothing; Opero AI plan checks (`ai-plan.test.ts`) | Real-device speech; Opero AI against a deployed server |
| F04 Customers | ✅ | `app/(tabs)/customers.tsx`, `app/customers/*` | Archive/delete-guard tests; snapshot test keeps original name on issued docs; customer page test | — |
| F05 Tasks | 🟡 | `app/tasks/*`, `features/notifications` | Snooze/complete/notification-id tests; DST date tests | Notification tap + delivery on device |
| F06 Quotes | ✅ | `app/documents/[id].tsx` | Issue once (same number on repeat), convert once (repeat reopens), accept/decline/void tests | — |
| F07 Invoices | ✅ | `app/documents/[id].tsx`, `payment.tsx` | Partial/full payment, overpayment rejected, double-tap payment recorded once, reversal with reason, void blocked until reversed | — |
| F08 PDF | 🟡 | `features/documents/pdf-html.ts`, `pdf.ts`, `app/documents/preview.tsx` | 48-line invoice rendered to 4 A4 pages in Chromium; A4/Letter; draft watermark | expo-print on device. Page numbers now stamped with pdf-lib (“Invoice INV-0042 - Page 3 of 4”), verified on a 4-page Chromium PDF |
| F09 Follow-ups | ✅ | `app/email.tsx` | Reminder uses actual remaining balance; copy/share; no sending | — |
| F10 Memory | ✅ | `app/search.tsx`, `features/search` | Results link to real records; capture search preview | — |
| F11 Settings | ✅ | `app/settings/*` | Business, documents & numbering, region, appearance, reminders, capture, billing, data, privacy, help, legal, about; defaults never change issued snapshots (test) | — |
| F12 Backup | ✅ | `features/backup`, `app/settings/data.tsx` | Round-trip preserves IDs/amounts/statuses/links; invalid/newer backups rejected without changes; dry-run preview before replace | Restore on a fresh physical install |
| F13 Paywall | 🟡 | `features/billing/*`, `app/paywall.tsx`, `app/settings/billing.tsx` | Usage ledger counts once per issue; paywall disables purchase without a real store price (test) | Google Play Billing (expo-iap) wired: store prices, purchase, acknowledge, restore, manage, sync on open. Needs the `opero_pro` product in Play Console, a device test with a license tester, and server-side verification; iOS not started |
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

## Next after launch (planned, D-045, D-046)
- Optional Google/email account with encrypted cloud backup (v8), then two-phone sync. Plan and open questions: `docs/ACCOUNTS_SYNC_PLAN.md`. Not started; needs founder approvals listed there.
- Foldable and tablet layouts in the same v8 build (D-046): centred column on medium screens, two panes on wide screens, real foldable screenshots for Play afterwards. Plan: `docs/LARGE_SCREENS_PLAN.md`. Not started.

## Trade quotations + Pro trial (1 Jan 2027, branch `claude/determined-keller-9gtzvd`, D-050/D-051)
From a contact's aluminium & glass quotation (used only as a format reference). Migration 6 (not shipped): item `section`
+ `measure_*`, document `specs`, `table_style`, `section_subtotals`, `sign_lines`. Domain: `features/documents/measure.ts`,
`sections.ts`, `specs.ts`, `sample-quote.ts`; PDF in `pdf-html.ts` (specs tables, simple table with the working, section
rows/subtotals, `richText` terms, sign lines, whole amounts via `formatMoney(..., { wholeUnits })` only when lossless).
Screens: line editor (section chips, sizes), `documents/specs.tsx`, Customize → Options, Settings → Documents → Amounts,
`onboarding/tour.tsx` (setup → tour → paywall if limits apply → templates). Logo saved on pick (`features/workspace/logo.ts`).
All new quoting features are Free. Pro trial: `offersFromStore` in `billing/store.ts` picks a free-trial offer when Play
lists one; the founder adds the offer in Play Console (docs/PLAY_BILLING.md Step 4b). JS-only (OTA-able; no new native
modules). Not device-tested yet. The website is unchanged until the release ships.

## v8 (24 Dec 2026, branch `claude/determined-keller-9gtzvd`, needs a new native build)
Sign-in and cloud backup are **not** in v8 (founder, 24 Dec 2026: "skip signing"; D-045 stays planned).
New native modules: expo-contacts (READ_CONTACTS only; WRITE_CONTACTS blocked), expo-store-review, expo-screen-orientation;
`orientation: default`. Built: take photo, import from contacts, send as image, Play review card, foldable/tablet layouts
(docs/LARGE_SCREENS_PLAN.md). Privacy policy updated for camera and contacts (site source; live after merge).
Free/Pro limits and the Upgrade screen at start are **on in v8** (founder, 24 Dec 2026: "Turn on with v8"; D-049), only
in builds with Google Play Billing (`limitsEnforced()`). Existing Free users get a one-time notice on Today (`tipsSeen`
`plans-start`); new users see the paywall after setup. **On release day:** change the website wording ("Right now every
feature is free", FAQ "How much does it cost?", pricing description in `scripts/site/build-site.mjs`) — not before, because
the site deploys from this branch. Check that `opero_pro` (monthly/yearly) is active in Play Console and do a licence-tester
purchase on the internal track before production.
Before release: Play **Data safety** has no new collected data (contacts and photos stay on the device), but the
contacts permission needs a check in Play Console; device tests on a phone and a Pixel Fold emulator.

## Website SEO and blog (24 Dec 2026)
100 articles on operopro.app (`/blog/`, `/compare/`; source `scripts/site/blog/`), structured data, Open Graph, sitemap
with lastmod, RSS, new nav/footer and the official Google Play badge. Rules for adding articles: docs/SEO.md. Build checks
every `[[slug]]` link; a checker found 0 broken links and 0 duplicate titles/descriptions across 122 pages. Next: submit
the sitemap in Google Search Console and Bing Webmaster Tools (founder's accounts).

## InvoiceBase / Invoice Manager parity (23 Dec 2026, D-047)
On branch `claude/determined-keller-9gtzvd`, not on `main` yet (merging starts an OTA). See docs/FEATURE_PARITY_PLAN.md
for the done / v8 / approval / to-build lists. `npm run check`: 33 suites, 281 tests. Checked in a web export with sample
data (Documents overview, Report, editor, Customize). Not tested on a device yet: invoice due notifications, Android
back-to-exit, print, image picker.

## Website v3 (9 Dec 2026, D-044)
- Google Play launch switch: `play` in `scripts/site/build-site.mjs` (or `OPERO_PLAY=off|preregister|live`): "preregister" turns the "Join the Android beta" buttons into "Pre-register on Google Play"; "live" makes them "Get it on Google Play" and drops the beta wording. Match it to Play Console; the Terms' "during the beta" line is legal text and changes separately.
- Landing page uses **real app screens** (`site/assets/screens/*-light|dark.webp`, 780×1688, follow the site theme) in a slim phone frame: hero and 4 feature cards with cropped screens (the sideways tour was removed at the founder's request). How they're made: docs/BRAND.md → "Website screenshots".
- Bricolage Grotesque (OFL, self-hosted) for headings; tinted canvas `#F3F5F9`, white cards, dark privacy band. Checked in Chromium at 1440 px, 390 px and dark mode (no horizontal scroll).

## Build v7 (shipped to Play internal testing, 8 Dec 2026)
- **Opero Blue rebrand** (D-042): new palette, gradient buttons, `ListGroup` cards, regrouped More tab, blue icon/splash/store graphics, website recoloured. Icon and splash are native, so this needs build v7 (not an OTA update). App screens have not been checked on a device yet.
- **Profit on every quote** (D-043): migration 4 (`document_items.cost_minor`), cost field in the line editor with live line profit, “Your profit” on drafts and issued documents. Repo, unit and screen tested; never on the PDF.
- **Website tools** (D-043): `/tools/` hub + 5 calculators, generated by `scripts/site/tools-pages.mjs`; checked in Chromium (desktop, phone, dark) with the same figures as the unit tests. sitemap.xml + robots.txt added — submit the sitemap in Google Search Console once deployed.
- App Business tools gained a **Job** tab.
- Website home: feature cards for **Send** (WhatsApp, email, Telegram, SMS, Slack) and **profit on quotes**, plus an "Inside the app" tour of five HTML-drawn screens (Today → price with profit → issued quote with Send quote → pick an app → tools), labelled illustrative. Not AI-generated images: those would show UI the app doesn't have. Swap in real device screenshots after v7 if wanted.

## Build v6 (8 Dec 2026)
- **Send menu** (D-039): issued documents → Send → WhatsApp / WhatsApp Business / Email / Telegram / Text / Slack & more, with logos. PDF attached where the app supports it. Untested on a device until v6 is installed; Expo Go shows link-only fallbacks.
- **Business tools** (D-040): margin/markup, hourly rate, break-even, tax. Unit + screen tested.
- **Pro locks** (D-041): built and tested with `ENFORCE_LIMITS=false`; turn on at production launch (with an in-app notice first).

