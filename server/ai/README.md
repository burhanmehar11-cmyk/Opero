# Opero AI server (Google Cloud / Firebase)

One HTTPS function, `assist`, that turns a Capture instruction into a structured **plan**
using Gemini. The app checks the plan against the user's own words, turns it into
allowlisted actions and shows them for approval, the same as the offline parser.

```
App ──(Firebase anonymous ID token + instruction text)──▶ assist (Cloud Functions, us-central1)
                                                           │  verify token · quota in Firestore · kill switch
                                                           └─▶ Gemini API (key in Secret Manager)
App ◀────────────── { plan } ─────────────────────────────┘
```

**What is sent:** the instruction text and the workspace locale. Customer lists, documents,
amounts and contact details stay on the phone. The text is not logged or stored. Firestore
holds only request counters per anonymous user per month.

**Not deployed.** Nothing here runs or costs anything until the founder does the steps below.

## Cost controls built in
| Control | Default | Where |
|---|---|---|
| Per-user monthly limit | 50 requests | `AI_MONTHLY_LIMIT` |
| Global daily cap (all users) | 200 requests | `AI_DAILY_GLOBAL_LIMIT` |
| Kill switch | on | `AI_ENABLED=false` → every request gets 503, app falls back offline |
| Max instances | 5 | `index.ts` |
| Input size | 2,000 characters | `plan.ts` |
| Output size | 2,048 tokens | `index.ts` |

At the defaults, the worst case is 200 requests a day at about 2k input and 600 output tokens
each. At the Flash prices in docs/STRATEGY.md that is about USD 0.75 a day (about USD 23 a
month), or about USD 1.50 a day after the January 2027 price rise. That's enough for the
closed beta (12 testers × 50 = 600 a month). A budget alert **emails you but does not stop
spending**; the cap and the kill switch do. Anonymous accounts are free to create, so the per-user
limit only slows abuse; the **global cap and the budget alert are the real cost limits**.
Turn on App Check (below) before a public launch.

## One-time setup (founder, about 30 minutes)
Do these in the Google Cloud / Firebase consoles signed in as the founder. Never paste
keys into chat, the repo or EAS variables other than the two public values in step 7.

1. **Project.** Create a Firebase project (for example `opero-prod`) at console.firebase.google.com.
   This also creates the Google Cloud project.
2. **Billing + budget.** Upgrade to the Blaze (pay-as-you-go) plan. In Google Cloud →
   Billing → Budgets & alerts, create a budget of **USD 10/month** with emails at 50 %, 90 % and 100 %.
   A billed project also moves Gemini to paid-tier data terms: prompts are not used to train models.
3. **Authentication.** Firebase → Authentication → Sign-in method → enable **Anonymous**.
4. **Firestore.** Firebase → Firestore → create the database (production mode, region `nam5`
   or one near your users). The rules in `firestore.rules` deny all app access; only the
   function writes counters.
5. **Gemini key.** At aistudio.google.com → API keys, create a key **in this same project**.
   In Google Cloud → APIs & Services → Credentials, restrict the key to the
   “Generative Language API”.
6. **Deploy** (from a computer with Node 22 and `npm i -g firebase-tools`):
   ```bash
   cd server/ai
   npm ci
   firebase login
   firebase use --add            # pick the project from step 1
   firebase functions:secrets:set GEMINI_API_KEY   # paste the key when prompted
   cp .env.example .env.<project-id>               # then set GEMINI_MODEL (see below)
   firebase deploy --only functions:assist,firestore:rules
   ```
   `GEMINI_MODEL` has no default on purpose. Copy the id of the current **Flash** model from
   ai.google.dev/gemini-api/docs/models (for example the stable `gemini-…-flash` id).
   Deploy prints the function URL, for example `https://assist-xxxx-uc.a.run.app`.
7. **Connect the app.** In expo.dev → Opero → Environment variables, add these as
   **plain text** (they are public by design; the Firebase web API key only identifies the
   project, and access is controlled by Auth plus this function):
   - `EXPO_PUBLIC_AI_ENDPOINT` = the URL from step 6
   - `EXPO_PUBLIC_FIREBASE_API_KEY` = Firebase → Project settings → General → Web API key

   Add them to the `preview` environment first. A new preview update then shows
   **Settings → Capture & voice → Opero AI (beta)**. The switch is off by default.
8. **Before production:** update the Play **Data safety** form (instruction text is sent to
   Opero's server for app functionality and processed by Google; it isn't stored or shared)
   and publish the updated privacy policy (docs/legal/PRIVACY_POLICY_DRAFT.md §5a). Only then
   add the two variables to the `production` environment.

## Operating
- **Turn AI off now:** `AI_ENABLED=false` in `.env.<project-id>`, then `firebase deploy --only functions:assist`.
  The app keeps working with the offline parser.
- **Change limits:** edit `.env.<project-id>`, then redeploy.
- **Logs:** Google Cloud → Logging; entries show user id, latency and token counts, never text.
- **App Check (recommended before public launch):** add `@react-native-firebase/app-check`
  (a native change, so it needs a new store build), register Play Integrity, send the token
  as `X-Firebase-AppCheck`, then set `REQUIRE_APP_CHECK=true`.

## Develop
```bash
cd server/ai && npm ci && npm run typecheck
```
`plan.ts` must stay in step with `src/features/assistant/ai-plan.ts` in the app. The app's
tests (`ai-plan.test.ts`) cover the plan checks.
