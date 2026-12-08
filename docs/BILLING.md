# Billing plan — Opero Pro with Paddle

_Researched 2 Dec 2026. Store rules are changing and under appeal; re-check before launch. Not legal advice._

## What the store rules allow (as researched)
| Store | Region | Selling a digital subscription (Opero Pro) |
|---|---|---|
| Apple App Store | **United States storefront** | Apps may link out to an external web checkout (e.g. Paddle) after the April 2025 *Epic v. Apple* ruling. Apple is appealing; commission terms for linked purchases are disputed between sources. Users must be told they are leaving Apple's payment system. |
| Apple App Store | Outside the US | In-App Purchase is still required (Guideline 3.1.1). Linking to Paddle for Pro would be rejected. (EU DMA alternative terms exist but carry their own fees and entitlements.) |
| Google Play | **United States** | External content links and alternative billing are allowed **if the developer enrols** in Google's US programs (launched 9 Dec 2025). Service fees apply (reported ~10% for auto-renewing subscriptions); fee reporting started 1 Oct 2026 for alternative billing. You must provide support, refunds and a dispute process. |
| Google Play | Outside the US | Google Play Billing required (other regional programs aside). |

Sources: [Paddle for mobile](https://developer.paddle.com/get-started/how-paddle-works/mobile/) · [Paddle hosted checkout for apps](https://developer.paddle.com/build/mobile-apps/link-out-mobile-app-hosted-checkout-app/) · [Paddle Web Monetization Kit](https://developer.paddle.com/get-started/starter-kits/web-monetization/) · [Paddle: Apple vs Epic](https://www.paddle.com/blog/apple-vs-epic-app-store-changes) · [RevenueCat on the ruling](https://www.revenuecat.com/blog/growth/apple-anti-steering-ruling-monetization-strategy) · [Google Play US policy update](https://support.google.com/googleplay/android-developer/answer/15582165?hl=en) · [App Store external links 2026 guide](https://appstorereview.app/guides/app-store-external-payment-links-digital-purchases)

## Status (8 Dec 2026) — D-037
- Paddle **live**: product Opero Pro, prices `pri_01m9amqwf729eb9x557kwps1w5` (US$9.99/month) and `pri_01m9ams0p9mhb68fy6m77brm1j` (US$79.99/year), client-side token in `scripts/site/paddle.json`, read-only API key as EAS Secret `PADDLE_API_KEY`. Domain approved.
- Site: checkout built; **public checkout off** (`publicCheckout:false`). Unlisted `operopro.app/checkout-test.html` (noindex) has live checkout for the founder's end-to-end test. After payment Paddle → `/thanks.html?txn=…` shows the Opero Pro code.
- Server: `/api/license` on EAS Hosting (preview deployed; production deploy pending founder OK).
- App: More → Plans → “Have an Opero Pro code?” (`src/app/redeem.tsx`, `features/billing/web-license.ts`); daily re-check; Billing shows Pro.
- Go-live checklist: buy monthly on checkout-test → code shown → enter in app (Expo Go preview) → Pro on → refund in Paddle → “Check now” → Pro off → set `publicCheckout:true`, rebuild, push; deploy server to production; merge to `main` for the production app.

## Recommended architecture (hybrid, no custom backend needed)
1. **Paddle hosted checkout for US customers** (iOS link-out + Google US external-links program). Paddle is merchant of record: it handles payment, sales tax/VAT, refunds and chargebacks.
2. **Native in-app purchase for everyone else** (App Store / Google Play), so Pro can be sold worldwide without rejection.
3. **RevenueCat as the single source of entitlement truth** for both: RevenueCat ingests Paddle web purchases and store purchases into one `pro` entitlement, keyed by an anonymous app user ID. This avoids building and securing our own webhook server. (Alternative without RevenueCat: a Supabase Edge Function receiving signed Paddle webhooks and an account system — more work, needs cloud approval.)
4. **Flow (US):** paywall → “Continue to secure checkout (Paddle)” disclosure → open Paddle hosted checkout in the browser with the app user ID → payment → Paddle redirects to `opero://billing/return` → app refreshes entitlement from RevenueCat → returns to the saved draft.
5. **Restore:** “Restore purchases” re-syncs store purchases; a web purchase is restored by signing in with the email used at Paddle checkout (needs RevenueCat’s web purchase redemption or an account — design decision for the founder).

The app already has the seams for this: `src/features/billing/store.ts` (adapter; reports *unavailable* until configured), `plans.ts` (limits, `ENFORCE_LIMITS`), the contextual paywall and Billing screens. No fake prices or fake purchases are shown.

## What the founder needs to do (I can't create accounts or accept terms)
- [ ] Paddle account; business verification; request approval for **hosted checkout for mobile apps**.
- [ ] Create Product “Opero Pro” with prices: USD 9.99/month and USD 79.99/year (D-036) in Paddle **sandbox** first.
- [ ] Approve a domain or redirect URL (`opero://billing/return`) in Paddle.
- [ ] Decide on RevenueCat (recommended) vs. own backend; create the RevenueCat project and connect Paddle.
- [ ] For non-US: App Store Connect subscription group + products; Google Play subscriptions with base plans; sandbox testers.
- [ ] Enrol in Google Play’s US external content links program (and accept its fees) if selling via Paddle on Android.
- [ ] Support email + refund policy page (required by Google’s programs and Paddle).
- [ ] Approve the **development build** (EAS credits) — native purchase SDKs don’t run in Expo Go.

## What I will implement once the above exist
Sandbox-only first: offerings from RevenueCat, Paddle link-out for US storefront, return deep link, entitlement refresh on foreground, purchase de-duplication, pending/cancel/expired/refund states, Restore and Manage, then enable `ENFORCE_LIMITS`. Each state in the premium guide’s billing matrix gets a recorded sandbox test.

## Keys and secrets
Only public client keys go in the app (`EXPO_PUBLIC_*`). Paddle API keys and webhook secrets stay server-side (RevenueCat or Edge Function secrets). See `.env.example`.
