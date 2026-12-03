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
| App name (≤30) | **Opero: Quotes & Invoices** |
| Default language | English (United States) — add English (UK) later |
| App or game / Free or paid | App · Free (Pro arrives later as an in-app subscription) |
| Category | Business |
| Contact email | support@operopro.app |
| Website | https://operopro.app |
| Privacy policy | https://operopro.app/privacy.html |

## Store listing
**Short description (≤80):**
Say it, review it, done. Quotes, invoices and follow-up reminders — offline.

**Full description (≤4000):**
```
Opero is the calm business assistant for freelancers, consultants and solo service owners.

Finish the quote and remember the follow-up before your next call. Type or say what you agreed — “Quote Sarah Malik USD 750 for brand identity design and remind me Friday at 10 AM to follow up” — and Opero prepares the customer, the quote and the reminder for you to review. Nothing is saved or sent until you confirm.

QUOTES & INVOICES THAT ADD UP
• Line items, quantities, discounts and tax calculated to the cent
• Issue numbered documents that can’t be changed by accident
• Clean PDF quotes and invoices — share them from any app
• Turn an accepted quote into an invoice in one tap

KNOW WHO OWES YOU
• Record payments as they arrive; balances update everywhere instantly
• Outstanding totals per currency — different currencies are never mixed
• Overdue invoices and polite payment-reminder drafts you send yourself

FOLLOW-THROUGH, HANDLED
• Tasks and reminders linked to the right customer and quote
• A Today view that leads with your next commitment
• Search across customers, notes, tasks and documents

YOURS, ON YOUR DEVICE
• No account needed and works offline
• Your records stay on your phone; export a full backup any time
• Opero never sends emails, collects payments or contacts your clients for you

Opero helps you prepare and track documents. It doesn’t provide tax, legal or accounting advice.
```

**Graphics:**
- App icon 512×512: `assets/brand/png/play-store-icon-512.png`
- Feature graphic 1024×500: `assets/brand/png/play-feature-graphic-1024x500.png`
- Phone screenshots (2–8, 16:9 or 9:16, min 320 px): take from the app with **Explore with sample data** (records are labelled “Sample”). Suggested set: Today · Capture review · Quote editor · Invoice with balance due · Customer page · PDF preview.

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

Re-do the Data safety form before adding Pro, analytics, cloud sync or any AI provider. **Opero AI (Gemini):** before `EXPO_PUBLIC_AI_ENDPOINT` is set for the `production` environment, declare *App activity → Other user-generated content* (Capture text) as **collected**, *processed ephemerally*, *not shared* (Google acts as our service provider), purpose **App functionality**, **optional** (user turns it on), encrypted in transit. The anonymous Firebase user id used for quotas is an identifier tied to that feature: review *Device or other IDs* when filling the form. Update the privacy policy (§5a) at the same time. See server/ai/README.md step 8.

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
