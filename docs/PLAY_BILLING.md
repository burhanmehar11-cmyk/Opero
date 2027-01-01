# Google Play in-app subscriptions — setup guide

_Written 8 Dec 2026 for Opero Pro (D-036/D-037). Play Console labels change often; if a menu name differs, use the search box at the top of Play Console. Not legal or tax advice._

**Goal:** people who install Opero from Google Play can tap **Upgrade to Pro** and pay with Google Play. Website buyers keep using Paddle + an Opero Pro code. Both unlock the same Pro.

| ID | Value (exactly) |
|---|---|
| Subscription product ID | `opero_pro` |
| Base plan — monthly | `monthly` · US$9.99 · every 1 month · auto-renewing |
| Base plan — yearly | `yearly` · US$79.99 · every 1 year · auto-renewing |

Product IDs are permanent and can never be reused, even after deletion — type them carefully.

## Order of work
1. **Founder:** payments profile (step 1).
2. **Claude:** add in-app purchases to the app (step 2).
3. **Claude + founder:** build versionCode 4 → upload to closed testing (step 3). _Uses EAS build credits — needs founder OK._
4. **Founder:** create the subscription and base plans (step 4).
5. **Founder:** add license testers, test free (step 5).
6. **Founder + Claude:** server check of purchases (step 6, recommended before production).
7. **Founder:** Data safety and listing updates (step 7), then production (step 8).

---

## Step 1 — Payments profile (merchant account) · founder · ~10 min
1. Play Console → **Monetize with Play → Monetization setup**. If it says a payments profile is needed, follow the link (or Play Console → **Settings → Payments profile**).
2. Enter: legal business or personal name (must match your ID/bank), address, contact email (support@operopro.app), and the **product type** "Software/apps".
3. Add a **bank account** for payouts (name must match the profile). Google sends a small test deposit to verify it — this can take a few days.
4. **Tax info** (Payments profile → Settings → Tax info): outside the US you normally submit a **W-8BEN** (individual) or **W-8BEN-E** (company) so US tax isn't withheld at the full rate. Follow the form's questions; ask a tax adviser if unsure.
5. Check that your country is on Google's list of supported **merchant locations** (Play Console Help → "Supported locations for developer & merchant registration").

You can't sell until this profile is complete, but you can do steps 2–4 while it's verified.

## Step 2 — In-app purchases in the app · Claude · ✅ done (8 Dec 2026, in build v4+)
- Add `expo-iap` (Google Play Billing). This adds the `com.android.vending.BILLING` permission Play looks for.
- **Upgrade to Pro** on Plans/paywall opens Google's payment sheet with the real local price from Play (never a hard-coded price).
- Purchase → acknowledged → Pro on. **Restore purchases** and **Manage subscription** (opens Play subscriptions) work.
- Renewals, cancellations, grace period and account hold are re-checked when the app opens.
- No link to the website or Paddle anywhere in the app (Play payments policy). The "Have an Opero Pro code?" screen stays.
- Native code changes → new build required (Expo Go can't test purchases).

## Step 3 — Build versionCode 4 and upload to closed testing
1. Claude runs an EAS production build (needs founder OK — build credits).
2. Download the `.aab` from expo.dev → project **opero** → **Builds** → Android production, version code 4.
3. Play Console → **Test and release → Testing → Closed testing** → your track → **Create new release** → upload the `.aab` → **Next** → **Save and publish** (closed tests are reviewed; this can take from a few hours to a few days).

Once version 4 is uploaded, Play unlocks subscriptions for the app.

## Step 4 — Create the subscription · founder · ~15 min
Play Console → **Monetize with Play → Products → Subscriptions → Create subscription**.

1. **Product ID:** `opero_pro` · **Name:** Opero Pro.
2. **Subscription details / benefits** (shown in Play's subscription center, up to 4 lines), for example:
   - Unlimited customers and issued documents
   - Payment links and QR codes on invoices
   - Deposits, recurring invoices and CSV reports
   - Opero AI: 300 captures a month
3. **Save**, then **Add base plan**:
   - **Base plan ID:** `monthly` · **Type:** Auto-renewing · **Billing period:** 1 month
   - **Grace period:** keep the default (lets a renewal with a failed card retry while Pro stays on)
   - **Account hold:** keep the default
   - **Resubscribe:** Allow
   - **Prices:** Set price → **United States: 9.99 USD** → use "Update prices for all countries" to convert at current rates, then review any you want rounded (e.g. PKR, INR, EUR).
   - **Save** → **Activate**.
4. **Add base plan** again:
   - **Base plan ID:** `yearly` · Auto-renewing · **1 year** · same settings · **79.99 USD** → convert → **Save** → **Activate**.
5. Add the free trial as Step 4b below (founder decision D-051, 1 Jan 2027).

## Step 4b — 7-day free trial for new subscribers · founder · ~10 min
The app (from the trade-quotations build) reads offers from Play: when a base plan has a free-trial offer the buyer is
eligible for, the plan card says "7 days free, then billed yearly", the button says **Start 7-day free trial**, and the
small print gives the price after the trial and the date to cancel by. With no offer, the paywall looks as before.

For **each** base plan (`yearly` first, then `monthly`): open `opero_pro` → the base plan → **Add offer**.
1. **Offer ID:** `trial-7d` (letters, numbers and hyphens; the app does not depend on the ID).
2. **Eligibility:** *New customer acquisition* → **Never had this subscription**. (Play hides the offer from anyone who
   already had Opero Pro, so a trial can't be repeated by reinstalling.)
3. **Phases → Add phase → Free trial → Duration: 7 days.**
4. Leave tags empty → **Save** → **Activate**.

Test it with a licence tester (Step 5): testers get a shortened trial. Older builds (v0.3.0 and earlier) ignore the offer
and keep selling the plain plan, so activating it is safe before the new build ships. When it is live, the website's
pricing text can mention the trial (`scripts/site/build-site.mjs`) — not before.

## Step 5 — Test without being charged · founder
1. Play Console (all apps level) → **Settings → License testing** → add the Gmail addresses of you and your testers → **License response: RESPOND_NORMALLY** → Save.
2. The same accounts must be **opted in to the closed test** and install Opero **from the Play Store** (not a sideloaded APK).
3. In Opero: More → Plans → **Upgrade to Pro**. Google's sheet shows **"Test card, always approves"** — no money is taken. (Other test cards let you try a declined payment.)
4. Test subscriptions renew fast: **monthly ≈ every 5 minutes, yearly ≈ every 30 minutes**, up to 6 renewals, then they cancel themselves.
5. Checklist (tell Claude the result of each):
   - [ ] Buy monthly → Pro on
   - [ ] Close and reopen the app → still Pro
   - [ ] Play Store → Payments & subscriptions → cancel → after the period ends, Pro off when the app reopens
   - [ ] Buy yearly on a second account → Pro on
   - [ ] Reinstall the app → More → Plans → **Restore purchases** → Pro back
   - [ ] "Declined" test card → clear error, stays Free

## Step 6 — Server check of purchases · recommended before production
Without this, a modified copy of the app could pretend to have bought Pro. With it, our existing server (`opero-ai.expo.app`) asks Google whether each purchase is real, the same way it asks Paddle for codes.

1. **Google Cloud** (console.cloud.google.com; the Gemini project is fine):
   - **APIs & Services → Library →** enable **Google Play Android Developer API**.
   - **IAM & Admin → Service accounts → Create** → name `opero-play` → no roles needed → Done.
   - Open it → **Keys → Add key → JSON** → a file downloads. **Don't send it to anyone or paste it in chat.**
2. **Play Console → Users and permissions → Invite new users** → the service account's email (ends in `iam.gserviceaccount.com`) → **App permissions → Opero**:
   - **View app information (read-only)**
   - **View financial data, orders and cancellation survey responses**
   - **Manage orders and subscriptions** (needed to verify/acknowledge subscriptions)
   - Invite. It can take up to 24 hours before Google accepts it.
3. **expo.dev** → project **opero** → **Environment variables** → **Add** → name `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` → paste the whole JSON file contents → visibility **Secret** → environments **production** and **preview**.
4. Tell Claude — the server route and app check are added without a new build.

_Optional, same account:_ give it **Release apps to testing tracks / production** permissions too and add the JSON under expo.dev → **Credentials → Android → Google Service Account Key**; EAS can then upload builds to Play automatically (no more manual `.aab` uploads).

## Step 7 — Policies and listing · founder
- **Store listing:** Play shows "In-app purchases" automatically once products exist.
- **App content → Data safety:** add **Financial info → Purchase history** — collected, not shared, purpose **App functionality**, required for purchases. (Google processes the payment; Opero sees only the purchase token and status.)
- **Privacy policy:** operopro.app/privacy.html already covers Google Play purchases.
- **Paywall rules (Claude implements):** price and period from Play, "renews automatically until cancelled", how to cancel (Play Store → Payments & subscriptions), links to Terms and Privacy.

## Step 8 — Production
Subscriptions go live for everyone when a release containing them is in **production**. Personal developer accounts need **12+ testers opted in for 14 days** in closed testing before production access (docs/PLAY_STORE.md). Google's service fee on subscriptions is **15%**.

## Money flow summary
| Bought | Paid via | Fee | Unlocks Pro by |
|---|---|---|---|
| In the app (Google Play) | Google Play Billing | 15% | Automatically; Restore purchases on a new phone |
| On operopro.app | Paddle (Merchant of Record) | ~5% + 50¢ | Opero Pro code → More → Plans → Have an Opero Pro code? |
