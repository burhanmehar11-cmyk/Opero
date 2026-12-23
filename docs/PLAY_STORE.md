# Google Play launch kit — Opero

_Prepared 2 Dec 2026. Verify current Play Console wording before submitting._

## Timeline
1. Play Console account approved (identity verification).
2. EAS production build (`.aab`) → **upload the first build manually** in Play Console (Google's API can't create the first release).
3. **Internal testing** (instant, up to 100 testers) → smoke test.
4. **Closed testing with ≥12 testers for 14 continuous days** — required for personal accounts created after 13 Nov 2023 ([Play Console Help](https://support.google.com/googleplay/android-developer/answer/14151465)). Organisation accounts are exempt.
5. Apply for **production access** → review (typically a few days) → **live**.

## App identity (permanent once uploaded)
| Field | Value |
|---|---|
| Package name | `app.operopro` (decided 2 Dec 2026) |
| App name (≤30) | **Opero: Invoice & Quote Maker** (suggested 23 Dec 2026; was “Opero: Quotes & Invoices”) |
| Default language | English (United States) — add English (UK) later |
| App or game / Free or paid | App · Free (Pro arrives later as an in-app subscription) |
| Category | Business |
| Contact email | support@operopro.app |
| Website | https://operopro.app |
| Privacy policy | https://operopro.app/privacy.html |

## Store listing
**Short description (≤80):**
Make quotes and invoices in one sentence. Send on WhatsApp. Get paid faster.

**Full description (≤4000):** _(updated 23 Dec 2026 for v7)_
```
Opero is the invoice and quote maker for freelancers, tradespeople, consultants and small service businesses. Say or type what you agreed with a client, check what Opero prepared, and send it from your own WhatsApp or email.

ONE SENTENCE TO A READY QUOTE
Type or say: “Quote Sarah Malik USD 750 for brand identity design and remind me Friday at 10 AM to follow up.” Opero drafts the quote, adds Sarah as a customer and sets the reminder. Nothing is saved until you review it and tap confirm.

QUOTES & INVOICES THAT ADD UP
• Line items, quantities, discounts and tax calculated to the cent
• Your logo and business details on every PDF
• Turn an accepted quote into an invoice in one tap
• Numbered documents that can’t be changed by accident once issued
• Deposits, and recurring invoice drafts you check before sending

SEE YOUR PROFIT BEFORE YOU QUOTE
• Add your own cost to any line and see profit and margin on the quote
• Your costs stay private: they never appear on the PDF or the message to your client

SEND IT YOUR WAY
• Share the PDF and a ready message on WhatsApp, WhatsApp Business, Telegram, Gmail, Outlook, SMS or any app on your phone
• Add your payment link and a QR code so clients can pay you the way you already get paid
• Opero never sends anything by itself. You send it, and mark it sent when you have

GET PAID FASTER
• A Get paid list of overdue invoices and quotes waiting for an answer
• Polite reminder messages, ready to send in one tap
• Record payments as they arrive; balances update everywhere
• Totals per currency, never mixed

STAY ON TOP OF THE WORK
• Tasks and reminders linked to the right customer and document
• A Today view that shows what needs you next
• Search across customers, notes, tasks and documents
• Track expenses and see simple reports, with CSV export

FREE BUSINESS TOOLS
• Margin and markup, price for a target margin, hourly rate, break-even and tax calculators
• A Job calculator that prices a job from your costs and the margin you want

YOURS, ON YOUR PHONE
• No account needed, and it works offline
• Your records stay on your device; export a full backup any time
• Light and dark mode

Opero helps you prepare and track quotes and invoices. It does not provide tax, legal or accounting advice and does not process payments.
```

**Graphics:**
- App icon 512×512: `assets/brand/png/play-store-icon-512.png`
- Feature graphic 1024×500 PNG: `assets/brand/png/play-feature-graphic-screens-1024x500.png` (headline + real app screens; source `scripts/brand/feature-graphic/`, re-render with `node scripts/brand/feature-graphic/render.cjs`). The logo-only version `play-feature-graphic-1024x500.png` is kept for the site preview image.
- Phone screenshots (2–8, 9:16): `assets/brand/play-screens/1-capture.png` … `5-everything.png`, 1080×1920 PNG, store style (bold headline on cobalt, tilted phone, pop-out cards that are zoomed regions of real screens; no ratings or reviews) (source `scripts/brand/store-screens/`, re-render with `node scripts/brand/store-screens/render.cjs`). Upload in order 1–5.

## Policy forms (answers for the current build)
| Form | Answer |
|---|---|
| **App access** | All functionality available without special access (no login). Note: “Tap ‘Explore with sample data’ to see a populated workspace.” |
| **Ads** | No ads |
| **Content rating** (IARC questionnaire) | Utility/productivity; no violence, sexual content, gambling, user-generated content sharing, or location sharing → expected **Everyone / PEGI 3** |
| **Target audience** | 18+ (business users); not designed for children |
| **News app** | No |
| **Financial features** | Opero records invoices and payments the user received elsewhere; it does **not** move money, lend, invest or hold funds. Select the option for apps without these financial services (wording varies — choose “none of the above”/“other” as appropriate). |
| **Health** | Not a health app |
| **Government app** | No |
| **Data safety** | **No data collected, no data shared.** All data stays on device; nothing is sent to the developer. Speech recognition is performed by the device’s speech service (Google), which is a system service, not Opero collecting data. Encryption in transit: not applicable (no transmission). Data deletion: users delete everything in-app (Data & backup → Delete all data) or by uninstalling. |
| **Permissions declared** | Microphone (`RECORD_AUDIO`) — only while recording a capture; Notifications (`POST_NOTIFICATIONS`) — task reminders. No location, contacts, SMS or storage permissions (external storage is explicitly blocked). |
| **Account deletion** | Not applicable — the app has no accounts. |

Re-do the Data safety form before adding Pro, analytics, cloud sync or any AI provider. **Opero AI (Gemini):** before `EXPO_PUBLIC_AI_ENDPOINT` is set for the `production` environment, declare *App activity → Other user-generated content* (Capture text) as **collected** and **shared** (Opero uses the Gemini API free tier, where Google may use the text to improve its products, so Google is not acting only as our service provider), purpose **App functionality**, **optional** (user turns it on), encrypted in transit. Update the privacy policy (§5a) at the same time. See server/ai/README.md step 8.

## Testers for the closed test
Need **12+ Google accounts opted in for 14 continuous days**. Create a Google Group (e.g. opero-testers@googlegroups.com) or an email list in Play Console, share the opt-in link, and ask testers to install and keep the app. Recruit a few extra so dropping below 12 doesn’t reset the clock. Ask them to try the first demo and report issues to support@operopro.app.

## Builds and submission (I run these once approved)
```bash
npx eas-cli@latest build --platform android --profile production
```
- EAS creates and stores the upload keystore; enrol in **Play App Signing** when you upload the first `.aab`.
- After the first manual upload, later builds go up with `eas submit --platform android` (needs a Google service-account JSON key, which you create in Google Cloud and add to EAS secrets — never commit it).
- After setup, pushes to `main` do this automatically — see docs/RELEASE.md → Automatic releases.
- `eas.json` → `preview` makes an installable `.apk` for quick device testing; `production` makes the `.aab` for Play.
