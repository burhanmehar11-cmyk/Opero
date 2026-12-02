# Release preparation

## Founder-supplied prerequisites
Apple Developer account · Google Play Console account · legal business name/address · support email (support@operopro.app — set up forwarding) · website https://operopro.app (built from `scripts/site/build-site.mjs`, deployed by `.github/workflows/pages.yml`): privacy https://operopro.app/privacy.html, terms /terms.html, refunds /refunds.html, support /support.html · trademark/name clearance · approval to use EAS build credits.

## Build
- `eas.json` profiles: `development` (simulator dev client), `development-device`, `preview` (internal distribution), `production` (store, auto-increment).
- First iOS beta: `npx eas-cli@latest build --profile production --platform ios` then `eas submit` — **only after approval**.
- `ios.config.usesNonExemptEncryption = false` (no custom crypto).

## Automatic releases (GitHub → Expo → Google Play)
Files: `.eas/workflows/deploy-to-production.yml`, `.eas/workflows/preview.yml`, `app.config.ts`.

| You push to | What happens | Reaches users |
|---|---|---|
| `main` (JS/design/text change) | checks → fingerprint matches the production build → OTA update on channel `production` (Android) | Next app launch (downloads in background, applies on the following launch) |
| `main` (native change: new package, permission, plugin, SDK, native `app.json` field) | checks → no matching build → `eas build` production `.aab` → `eas submit` to Play **internal** track as **draft** | After you roll the draft out (or promote it to closed testing) in Play Console |
| `claude/**`, `feature/**` | Expo Go preview update on branch `preview` (runtime `exposdk:58.0.0`) | Expo Go / preview APK |

- Add `[eas skip]` to a commit message to skip the workflows for that push.
- One-time setup: link the GitHub repo in the Expo project (Project settings → GitHub), and upload a Google Play service-account JSON key to EAS (expo.dev → Credentials → Android → `app.operopro` → Google Service Account Key). Never commit that key.
- Manual equivalents: `APP_VARIANT=expo-go npx eas-cli@latest update --branch preview --environment preview` (Expo Go preview); `npx eas-cli@latest update --channel production --platform android --environment production` (live OTA).
- An OTA update can't change native code, permissions or the app icon/name — those always go through a store build.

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
