# CLAUDE.md — Opero conventions for AI agents and contributors

Read `AGENTS.md` (Expo guidance) and `docs/PROGRESS.md` (current state) first. The master product brief is summarised in `docs/PRODUCT.md`.

## Stack (verify before upgrading — do not trust memory)
Expo SDK 58 · React Native 0.88 · React 19.3 · TypeScript 6 · Expo Router (routes in `src/app/`) · expo-sqlite · Zod 4 · date-fns 4 + @date-fns/tz · Jest (jest-expo) · RNTL 14 (async `render`/`fireEvent`).

- Install native packages with `npx expo install <pkg>` (offline here: `EXPO_OFFLINE=1 npx expo install <pkg>`).
- `src/app` contains routes only — **never put tests or helpers there** (Expo Router bundles every file in it as a route; CI's bundle job will fail). Domain logic lives in `src/features/<feature>/` with colocated `*.test.ts`.
- Components use semantic color roles from `useTheme()`; never hard-code hex values outside `src/theme` and `assets/brand/palette.json`.

## Non-negotiable product rules
1. **Local-first.** SQLite is the source of truth. Core workflows must work offline and without AI.
2. **Human approval.** The assistant only proposes allowlisted actions (`src/features/assistant/schema.ts`). Writes happen in `confirmProposal` — one transaction, idempotent. Never add actions that send messages, delete records or mark invoices paid without an explicit product decision.
3. **Never invent facts.** No guessed emails, phone numbers, tax rates or customer details. Missing data stays empty and is shown as missing.
4. **Money is integer minor units**; quantities are thousandths; rates are basis points. All totals come from `calculateTotals` in `src/lib/money.ts`. Never compute money with floats.
5. **Issued documents are immutable.** Correct via duplicate or void/reissue. Numbers are assigned transactionally in `issueDocument`.
6. **Dates:** instants stored as UTC ISO; document dates as local `YYYY-MM-DD`; "today" uses the workspace time zone.
7. **No secrets in the repo.** Only `EXPO_PUBLIC_*` values reach the client and must be safe to expose. No paid services, store submissions, cloud resources or live billing without founder approval.
8. **Don't simulate.** No fake sync, fake purchases, fake metrics or placeholder buttons. If something isn't available, the UI says so.

## Data layer
- Schema: `src/db/schema.ts`. Add a new migration; never edit a shipped one.
- Every tenant table has `workspace_id`; composite FKs enforce same-workspace links.
- Repositories call `emitChange(...tables)` after writes; screens use `useLiveQuery(query, tables, deps)`.

## Before you commit
```bash
npm run check
```
Also run `npx expo export --platform ios --platform android` when touching native config or imports. Update `docs/PROGRESS.md` and `CHANGELOG.md` for user-visible changes. Commit messages: conventional style (`feat:`, `fix:`, `docs:`, `chore:`, `test:`). Work on feature branches; never force-push shared branches.

## Design (read docs/BRAND.md)
"Opero Blue" (D-042): white canvas, cobalt primary, navy hero cards, orange only for the one thing to notice. Group settings-style lists in `ListGroup`. Ledger primitives: use `src/components/ledger.tsx` primitives (PageHeader, SectionTitle, LedgerRow, SummaryRow, HeroCard, InfoNote) and `formatCode` for money in lists. Page titles render in content (34 pt); the native header shows only the back label and one text action. One filled primary button per screen; secondary actions are `variant="link"`.

## Current state (keep updated)
- Phase 0–2 complete; Phase 3 assistant complete for the deterministic parser + native speech (speech untested on device).
- Premium ledger UI (v0.2) implemented across all screens; payment reversals, usage ledger and idempotent issue/convert/payment in schema v2.
- Purchases: Google Play Billing via `expo-iap` in `features/billing/store.ts` (subscription `opero_pro`, base plans `monthly`/`yearly`, prices always from the store). Pro = store subscription OR active Opero Pro code (`recomputePlan`). No server-side Play verification yet. iOS/Expo Go report unavailable. Limits on from v8 (`ENFORCE_LIMITS=true`, D-049) but only where `purchasesSupported()` — use `limitsEnforced()`, never the constant. Guide: docs/PLAY_BILLING.md.
- Phase A money features done (payment link + QR, deposits, Get paid list, recurring drafts, expenses, reports/CSV; migration 3).
- Opero AI: Gemini behind our endpoint in `server/ai` (API-only Expo project for EAS Hosting; separate npm package, excluded from app tsconfig/eslint/jest). **Off in production** (`AI_ENABLED=false` on EAS; the server is deployed for /api/license). Turning it on needs founder approval. The model returns a plan; `ai-plan.ts` checks it against the user's words. Off by default; hidden unless `EXPO_PUBLIC_AI_ENDPOINT` is set. No Firebase. Deploying, billing and production variables need founder approval (server/ai/README.md).
- Pricing D-036: Free / Pro US$9.99 mo · US$79.99 yr (`plans.ts` and `scripts/site/build-site.mjs` must match). Website = `node scripts/site/build-site.mjs` → `site/` (GitHub Pages). Blog/compare articles: `scripts/site/blog/posts/*.mjs` — follow docs/SEO.md (dated, sourced competitor facts; real app labels; no fake ratings). The app never links to web checkout.
- Paddle (D-037), **web sales off** (D-038 — Google Play only; code row hidden unless a code is already stored): live config in `scripts/site/paddle.json` (public values only; `publicCheckout` gate). Codes checked by `server/ai/app/api/license+api.ts` (**deployed to production** https://opero-ai.expo.app/api/license, 8 Dec 2026) with EAS variable `PADDLE_API_KEY`; app side `features/billing/web-license.ts` + `src/app/redeem.tsx`.
- Send (D-039): `src/app/send.tsx` + `features/send/*` hand a PDF + message to the user's own app (react-native-share for WhatsApp/WA Business/Telegram with PDF, expo-mail-composer for email attachments, sms: link, share menu). Package visibility via `plugins/with-share-targets.js` (specific packages only). Never sends by itself; "Sent" only after the user confirms. Brand colours live in `src/theme/brands.ts`, logos in `components/brand-logo.tsx`.
- Business tools (D-040): `features/tools/calculators.ts` (integer maths, bp) + `src/app/tools.tsx`. Free. The website's /tools/ pages are generated from the same file (`scripts/site/tools-pages.mjs`, D-043) — rebuild the site after changing it.
- Line cost / profit (D-043): `document_items.cost_minor` (migration 4) is private — never add it to the PDF, Send message, CSV or AI. Profit via `features/documents/profit.ts`.
- Pro locks (D-041): `canUseFeature`/`useProFeature`/`ProGate`/`ProLockedRow`; locked only when `limitsEnforced()`; existing records never locked.
- Motion: use `src/components/motion.tsx` (RN Animated, Reduce Motion aware) — no Reanimated, to keep the native fingerprint.
- Cloud sync and RevenueCat are **not implemented** and require founder approval.
- Releases: push to `main` → EAS Workflows (`.eas/workflows/`) publishes an Android OTA update, or builds + submits to Play when the fingerprint changes. Expo Go previews: `APP_VARIANT=expo-go eas update --branch preview --environment preview`. Don't edit `runtimeVersion` in app.json — it lives in `app.config.ts`.
- InvoiceBase/Invoice Manager parity (D-047, docs/FEATURE_PARITY_PLAN.md): templates (`features/documents/templates.ts`, looks frozen on issue, `copyLook`), signatures, saved items (`features/catalog`), saved texts (`features/saved-texts`), attachments, PDF languages (`pdf-labels.ts`), Report (`features/reports/dashboard.ts`), invoice due alerts (`features/notifications/invoice-alerts.ts`). Migration 5 (not shipped yet) adds the template/signature/catalog/attachment tables plus PO number, shipping, language, font size, line unit/discount, business website/tax label/licence and client shipping address/tax id. Line discounts and shipping go through `calculateTotals`.
- v8 (D-048, branch): take photo (`features/media/photo-source.ts`), contacts import (`features/customers/from-contact.ts`, READ only), send as image (`features/documents/image-script.ts` + `components/document-image.tsx`, no native module), Play review card (`features/feedback/rate.ts`), large screens (`theme/size-class.ts`, `components/two-pane.tsx`, `components/pane.tsx`; detail screens live in `components/screens/` with thin routes). Use `useOpen()`/`useBack()`/`ScreenAction` in detail screens so they work as panes. No sign-in in v8.
- Trade quotations (D-050, migration 6, not shipped): size lines (`features/documents/measure.ts`, BigInt, quantity + unit recomputed in the repo), line sections (`sections.ts`), specification tables (`specs.ts`, JSON on the document), `table_style` full/simple, section subtotals, sign lines, whole amounts (`amountDecimals` setting; never hides a real fraction). All Free. First-run tour `src/app/onboarding/tour.tsx` with fictional samples (`sample-quote.ts`). Logo saves on pick.
- Pro trial (D-051): a Google Play free-trial offer on the base plans; `offersFromStore` exposes `trial` only when Play lists it, and `purchase(..., { withTrial })` buys with its token. Never a local trial clock.
- See `docs/PROGRESS.md` for the F01–F15 matrix and known gaps.
