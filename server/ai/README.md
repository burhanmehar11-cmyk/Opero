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

## Settings (expo.dev → project `opero-ai` → Environment variables)
| Name | Visibility | Value |
|---|---|---|
| `GEMINI_API_KEY` | **Secret** | the Gemini key (paste it here, nowhere else) |
| `GEMINI_MODEL` | Plain text | the current stable Flash model id from ai.google.dev/gemini-api/docs/models |
| `AI_ENABLED` | Plain text | `true`, or `false` to switch AI off (redeploy after changing) |

Then in the **Opero app** project add `EXPO_PUBLIC_AI_ENDPOINT` = `https://<deployment>.expo.app/api/assist`
(preview environment first). That public URL is not a secret.

## Cost controls
| Control | Where |
|---|---|
| **Hard cap:** requests per day / per minute on the key | Google Cloud console → APIs & Services → Generative Language API → Quotas (set e.g. 200 requests/day) |
| Budget alert (emails only, does not stop spending) | Google Cloud → Billing → Budgets & alerts, e.g. USD 10/month |
| Kill switch | `AI_ENABLED=false` + redeploy → app falls back to the offline parser |
| Input ≤ 2,000 chars, output ≤ 2,048 tokens, 20 s timeout | `app/api/assist+api.ts` |
| Best-effort 10 requests/min per IP (per server instance, not a hard cap) | `app/api/assist+api.ts` |

There are no per-user accounts, so there's no per-user monthly limit yet; the Google quota is
the real limit. Add accounts (or App Check-style attestation) before a public launch.

**Data terms:** use a key from a Google Cloud project **with billing turned on**. On Gemini's
free tier Google may use prompts to improve its products and humans may review them, which
isn't acceptable for customer details.

## Deploy
```bash
cd server/ai
npm ci
npm run deploy        # preview URL
npm run deploy:prod   # production URL
```
The first `eas deploy` links this folder to an `opero-ai` project on the Expo account.

## Develop
```bash
cd server/ai && npm ci && npm run typecheck
npx expo serve        # local server; POST http://localhost:8081/api/assist
```
`src/plan.ts` must stay in step with `src/features/assistant/ai-plan.ts` in the app. The app's
tests (`ai-plan.test.ts`) cover the plan checks.
