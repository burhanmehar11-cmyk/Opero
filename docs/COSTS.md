# Cost sheet (verify current terms before launch)

**Current paid-API spend: $0.** The app makes no network calls; capture uses an on-device parser and OS speech recognition.

| Item | Needed for | Typical cost (verify) | Status |
|---|---|---|---|
| Apple Developer Program | TestFlight, App Store | $99/year | Founder to enrol |
| Google Play Console | Play testing & release | $25 one-time | Founder to enrol |
| Expo / EAS | Cloud builds, submit, updates | Free tier with limited monthly builds; paid plans add capacity | **Ask before using build credits** |
| Local builds (alternative) | iOS/Android binaries | $0 (needs a Mac with Xcode for iOS) | Available |
| Domain + simple site | Support & privacy URLs (store requirement) | ~$10–20/year + free static hosting | Needed before submission |
| Supabase | Optional auth/sync/backup | Free tier, then paid per project | Not used; needs approval |
| RevenueCat | Subscriptions | Free up to a revenue threshold, then % of revenue | Not used; needs approval |
| Gemini API (Opero AI) | Optional AI capture | Per token on a **billed** Cloud project (free tier may train on prompts — not used). Beta defaults cap spend at ≈ USD 0.75/day (200 requests/day global, 50/user/month) | Code ready in `server/ai`, **not deployed**; founder creates project + budget alert |
| Cloud Functions + Firestore + Firebase Auth (anonymous) | AI endpoint, usage counters | Within free quotas at beta volume; Blaze plan required for Functions | Not deployed |
| Apple/Google commission | Subscription revenue | 15–30% | Applies once Pro is sold |
| OS speech recognition | Voice capture | No fee to us; OS may rate-limit | In use (dev build) |

Notes: Opero does not promise permanent free operation. Before launch, re-check every price above on the vendor's own site and record the date.
