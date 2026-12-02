# Release preparation

## Founder-supplied prerequisites
Apple Developer account · Google Play Console account · legal business name/address · support email (support@operopro.app — set up forwarding) · website https://operopro.app (built from `scripts/site/build-site.mjs`, deployed by `.github/workflows/pages.yml`): privacy https://operopro.app/privacy.html, terms /terms.html, refunds /refunds.html, support /support.html · verified bundle id (`com.opero.app` is a placeholder) · trademark/name clearance · approval to use EAS build credits.

## Build
- `eas.json` profiles: `development` (simulator dev client), `development-device`, `preview` (internal distribution), `production` (store, auto-increment).
- First iOS beta: `npx eas-cli@latest build --profile production --platform ios` then `eas submit` — **only after approval**.
- `ios.config.usesNonExemptEncryption = false` (no custom crypto).

## Store listing draft
- **Name:** Opero — Business Assistant (verify availability)
- **Subtitle (iOS, 30):** Quotes, invoices & follow-ups
- **Short description (Play, 80):** Say it, review it, done. Quotes, invoices, tasks and reminders — offline.
- **Description:** Opero is the calm business assistant for freelancers and solo service owners. Type or say what you need — “Quote Sarah $750 for branding and remind me Friday at 10” — and Opero prepares the customer, quote and reminder for you to review. Nothing is saved or sent until you confirm. • Quotes and invoices with exact totals and clean PDFs • Record payments and see who owes you, by currency • Tasks and reminders linked to the right customer • Notes and search across your records • Email drafts you send yourself • Works offline, no account needed • Your data stays on your device; export a backup anytime. Opero doesn’t provide tax or legal advice.
- **Keywords:** invoice, quote, estimate, freelancer, reminders, voice, small business, receipts, clients, follow up
- **Category:** Business / Productivity · **Age rating:** 4+ / Everyone

## Screenshots
Must use real app screens with labelled demo data (“Explore with sample data” workspace — every record is prefixed “Sample ·”). Capture on a device/simulator at 6.9", 6.5" (iOS) and phone (Play). Not yet produced: no simulator in the build environment. Feature graphic and icons are ready in `assets/brand/png/`.

## Privacy declarations (current build)
- **Data collected by developer:** none (no servers, analytics or tracking). App Store “Data Not Collected”; Play Data safety “No data collected/shared”. Re-evaluate if cloud, analytics or AI providers are added.
- **Permissions:** microphone + speech recognition (voice capture only), notifications (reminders), photo library (optional logo via picker).
- **Account deletion:** no account exists; in-app “Delete all data” erases local data.

## Reviewer notes draft
“Opero works without an account. Tap ‘Explore with sample data’ to see a populated workspace. Capture (center button) accepts typed instructions; voice uses on-device/OS speech recognition. The app never sends messages or processes payments. Subscriptions are not offered in this build.”

## Submission checklist
- [ ] Real-device test pass (iOS first), including airplane mode
- [ ] Voice, notifications, PDF share, backup/restore verified on device
- [ ] Accessibility pass (VoiceOver/TalkBack, largest text, reduced motion, dark mode)
- [ ] Screenshots from real screens
- [ ] Privacy policy + terms reviewed by counsel and hosted
- [ ] Support URL live
- [ ] Version/build numbers set; release notes written
- [ ] Founder approval to build, submit and publish
