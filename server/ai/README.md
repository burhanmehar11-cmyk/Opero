# Opero AI endpoint (EAS Hosting)

A tiny API-only Expo project with one route, `POST /api/assist`. It holds the Gemini key
server-side and turns a Capture instruction into a structured **plan**. The app checks the
plan against the user's own words, turns it into allowlisted actions and shows them for
approval, the same as the offline parser. No Firebase, no database.

```
App ──(instruction text + locale)──▶ /api/assist on EAS Hosting ──(x-goog-api-key)──▶ Gemini API
App ◀───────────── { plan } ───────────────┘
```

**What is sent:** the instruction text and the workspace locale. Customer lists, documents,
amounts and contact details stay on the phone. The text is not logged or stored.

## Where it runs
Deployed with EAS Hosting under the **opero** Expo project (`app.json` here uses its project id),
so it shares that project's environment variables. Dev domain: `opero-ai`.
- Preview alias used by testers: `https://opero-ai--beta.expo.app/api/assist`
- `GET /api/assist` is a health check: whether a key is set, the configured model, whether the key
  can use it, and which Flash models the key can see. No secrets, no user data.

## Settings (expo.dev → opero → Environment variables)
| Name | Visibility | Value |
|---|---|---|
| `GEMINI_API_KEY` | **Secret** | the Gemini key (paste it here, nowhere else) |
| `GEMINI_MODEL` | Plain text | `gemini-3.5-flash-lite` (works on the free tier; `gemini-3.8-flash` returned 429/503 there) |
| `GEMINI_FALLBACK_MODELS` | Plain text | comma-separated, tried when the main model is overloaded: `gemini-3.1-flash-lite,gemini-flash-lite-latest` |
| `GEMINI_THINKING_LEVEL` | Plain text | optional; default `low` |
| `AI_ENABLED` | Plain text | `false` switches AI off (redeploy after changing) |

In the app, `EXPO_PUBLIC_AI_ENDPOINT` = `https://opero-ai--beta.expo.app/api/assist` (preview
environment) turns on the Opero AI switch. Set it only once the endpoint answers reliably.

## Cost controls
| Control | Where |
|---|---|
| **Hard cap:** requests per day / per minute on the key | Google Cloud console → APIs & Services → Generative Language API → Quotas (set e.g. 200 requests/day) |
| Budget alert (emails only, does not stop spending) | Google Cloud → Billing → Budgets & alerts, e.g. USD 10/month |
| Kill switch | `AI_ENABLED=false` + redeploy → app falls back to the offline parser |
| Input ≤ 2,000 chars, output ≤ 2,048 tokens, 27 s budget, low thinking | `app/api/assist+api.ts` |
| Best-effort 10 requests/min per IP (per server instance, not a hard cap) | `app/api/assist+api.ts` |

There are no per-user accounts, so there's no per-user monthly limit yet; the Google quota is
the real limit. Add accounts (or App Check-style attestation) before a public launch.

**Free tier (founder decision, D-035).** Flash-Lite answers in about 1–7 s on the free tier; the newest Flash model
returned `429 RESOURCE_EXHAUSTED` / `503 high demand`. On the free tier Google may use prompts to
improve its products and humans may review them — disclosed to users before they turn AI on.
Turning on billing later switches to paid-tier terms (no training) with no code change.

## Deploy
```bash
cd server/ai
npm ci
npx expo export -p web
eas deploy --environment preview --alias beta   # updates https://opero-ai--beta.expo.app
eas deploy --environment production --prod      # https://opero-ai.expo.app (founder approved 3 Dec 2026)
```
If the alias still serves the old version, run `eas deploy:alias --alias beta --id <deployment id>`.

## Develop
```bash
cd server/ai && npm ci && npm run typecheck
npx expo serve        # local server; POST http://localhost:8081/api/assist
```
`src/plan.ts` must stay in step with `src/features/assistant/ai-plan.ts` in the app. The app's
tests (`ai-plan.test.ts`) cover the plan checks.

## Opero Pro codes — `/api/license` (D-037)
- `POST /api/license {code}` → `{ license: { active, status, period, validUntil, endsAt, subscriptionId } }`. The code is a Paddle transaction id (`txn_…`, shown on operopro.app/thanks.html) or subscription id (`sub_…`).
- Needs `PADDLE_API_KEY` (EAS **Secret**, read-only: Subscriptions + Transactions, optionally Customers). Live keys use api.paddle.com; `pdl_sdbx_` keys use the sandbox API.
- Optional: `PADDLE_PRO_PRICE_IDS` (comma-separated; default = the two live Opero Pro prices), `LICENSE_ENABLED=false` kill switch.
- `GET /api/license` → `{ hasKey, keyWorks, environment }` health check (no codes). Preview (8 Dec 2026): key present, live, accepted by Paddle.
- Stores nothing; logs only latency and status. 8 requests/min per IP (best effort).
