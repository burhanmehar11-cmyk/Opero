# Strategy v2 — from invoice maker to AI office manager

_3 Dec 2026. Research via web search and Product Hunt; vendor sites couldn't be opened from the build environment, so prices are from third-party pages and conflict — verify before quoting them publicly._

## What the market looks like now
| Competitor | What they do with AI | Price signal |
|---|---|---|
| **SMASH Voice to Invoice** (PH, Jul 2026) | “Build and send quotes as fast as you can talk” | — |
| **Angebotsmeister** (PH, Oct 2026, DE) | Speak the job → quote | — |
| **inVOICE**, **Voice2Invoice**, **Invoice AI**, **BillForge** | Voice/text → invoice; AI follow-up emails on paid tiers | Free 3–15/mo; Pro ~$3–20/mo |
| **Joist** (1.3M contractors) | “Estimate with AI” / “Invoice with AI” from text or voice, on all plans; e-signature, card/PayPal payments, recurring invoices | ~$8–32/mo |
| **Jobber** | Copilot included in every plan; AI Receptionist add-on (~$29–99/mo) | ~$29–399/mo |
| **HoneyBook** | AI chat, email drafts, meeting notes on every plan; late-payment risk scoring, cash-flow forecast | ~$19–79/mo |
| **Bonsai** | Invoices generated from tracked time; contracts + projects | — |
| **Empacer** (PH #1 of the day, Oct 2026) | Voice-first assistant for small businesses | — |
| **AlterContacts** (PH #1, Nov 2026) | AI client-relationship assistant that “thinks and does ahead” | — |

Sources: [Every AI](https://every.ai/blog/ai-invoice-generator/) · [BillForge](https://billforge.io/blog/best-ai-invoice-apps-2026) · [inVOICE](https://invoice.is/) · [Voice2Invoice](https://veetoo.fly.dev/) · [Invoice AI](https://invoice-ai.cloud/) · [Joist](https://www.joist.com/llm-info/) · [Joist AI support](https://support.joistapp.com/en/articles/16760523) · [Jobber (Contractor ToolStack)](https://contractortoolstack.com/software/jobber/pricing/) · [Jobber (TechRadar)](https://www.techradar.com/pro/software-services/jobber-crm-review) · [HoneyBook/Bonsai roundup](https://resources.rework.com/tools/ai-tools/best-ai-tools-for-freelancers-2026) · [Product Hunt: SMASH](https://www.producthunt.com/products/smash-voice-to-invoice), [Angebotsmeister](https://www.producthunt.com/products/angebotsmeister), [Empacer](https://www.producthunt.com/products/empacer), [AlterContacts](https://www.producthunt.com/products/alter-contacts-ai-client-relationships)

### What this means
1. **“Say it → invoice” is table stakes.** At least six apps do it, and Joist, Jobber and HoneyBook include AI on every plan. We can't charge for it on its own.
2. **People pay to get paid.** Paid tiers sell online payment links, automatic reminders, client portals, deposits and recurring billing ([NerdWallet](https://www.nerdwallet.com/business/software/best/freelance-invoice-software), [Quicken](https://www.quicken.com/blog/best-invoicing-and-payment-tracking-tools-for-small-businesses/), [Fueler](https://fueler.io/blog/best-invoice-and-payment-tools-for-freelancers)).
3. **The open space is an assistant that follows through.** Most tools create the document and stop. Very few look after the money owed and the client relationship afterwards: knowing who to chase, drafting the chase, noticing a quote went quiet. That is where Opero should compete.

**Positioning:** *Opero is the AI office manager for solo service businesses: it turns what you say, photograph or paste into quotes, invoices and follow-ups, then makes sure you get paid.*

## The AI agent (“Ask Opero”)
It keeps the existing rules: AI only **proposes**, you approve every write, nothing is sent automatically, and missing facts are left blank.

| Capability | Example | Needs |
|---|---|---|
| Capture from anything | Voice note, photo of handwritten notes or a site, a pasted WhatsApp or email thread → customer + quote lines + follow-up | Multimodal model |
| Ask your business | “How much has Sarah paid this year?” “Which quotes haven't been answered in 7 days?” Answers cite real records | Tool calls over local data |
| Money briefing | Every morning: what's overdue, what to chase, drafted messages ready to share | Rules + model for wording |
| Proposal writer | Turns rough lines into a clear scope, timeline and terms on the quote | Model |
| Price helper | “You usually charge USD 90/h for this kind of work” (from *your own* past documents, never invented) | Local data + model |
| Receipt scan | Photo → expense with amount, date and category | Vision model (cloud), or Gemini Nano on supported Android phones |
| Translate | Send a quote in the client's language | Model |

**Architecture (built, not deployed — `server/ai`).** The app never holds an API key. It signs in anonymously with Firebase Auth and calls one Cloud Function (`assist`) that verifies the token, counts the request against a monthly and a global daily cap, and calls Gemini with the key from Secret Manager. Gemini returns a **plan** with facts copied from the user's words; the app (`ai-plan.ts`) checks every price, quantity, currency, name, email, phone and date against the original text, drops anything not found, and builds the same allowlisted proposal you review today. The server never sees the customer list. Without a connection, over quota, or with AI turned off, the offline parser still works.

**Provider: Gemini Flash (recommended), with the adapter kept provider-neutral so ChatGPT can be swapped in.**
- It handles images and audio as well as text, and is cheap: about $0.75 per 1M input tokens and $3.75 per 1M output tokens for the current Flash model. Third-party sources give this price until 31 Dec 2026, rising to $1.50 / $7.50 afterwards. OpenAI's mini models cost about the same ($0.25–0.75 in, $2–4.50 out). Sources: [CloudZero](https://www.cloudzero.com/blog/gemini-pricing/), [DEV](https://dev.to/nilesharma0108/gemini-api-pricing-in-2026-gemini-4-carbon-doubles-dec-1-plus-flash-free-tier-and-batch-rates-50ni), [BenchLM](https://benchlm.ai/openai/api-pricing), [ModelPricing](https://modelpricing.ai/models/openai/gpt-5-mini).
- **Rough cost per user:** one capture is about 2k tokens in and 600 out, roughly USD 0.004 (USD 0.008 after the January price rise). A heavy user making 300 AI actions a month costs about USD 1.20–2.40, which leaves a healthy margin on a USD 9.99–14.99 Pro plan.
- **Privacy:** on Gemini's **free tier, Google may use prompts to improve its products and humans may review them**. Customer data must not go through the free tier. A Cloud project with billing turned on gets paid-tier terms: prompts aren't used for training and are logged only for abuse detection ([Gemini API terms](https://ai.google.dev/gemini-api/terms)).
- **Alternative:** Firebase AI Logic calls Gemini without a server of our own, protected by App Check ([docs](https://firebase.google.com/docs/ai-logic/app-check)). That trades the server for a Firebase native dependency and gives less control over quotas. Founder chose Google Cloud (3 Dec 2026), so we use our own Cloud Function on the same Firebase project: full control over quotas and prompts, no native dependency until App Check is added.

## Features that earn money (non-AI)
| Feature | Why |
|---|---|
| **Payment link + QR on invoices** (your own Stripe, PayPal or Wise link; Opero never touches the money) | Clients pay faster; it's the top reason people upgrade |
| **Deposits and milestone invoices** | Standard for service work |
| **Recurring invoices** | Retainers and monthly clients |
| **Chase list + one-tap reminders** via WhatsApp, SMS or email share sheet (you send) | Follow-through; Joist lacks automated follow-ups |
| **Expenses and profit per job/customer** | “Did this job make money?”; leads into receipt scanning |
| **Services catalog** (saved items and rates) and quote templates | Speed |
| **Reports + CSV for your accountant** (income, outstanding, tax collected) | Reason to keep paying |
| Later: **client portal** (accept and sign a quote, pay an invoice), automatic email reminders | Needs cloud and a product decision on sending |

## Plans (hypothesis)
| | Free | Pro (USD 9.99–14.99/mo) |
|---|---|---|
| Offline capture, customers, tasks | ✅ | ✅ |
| Issued documents | 5/month | Unlimited |
| Payment links, deposits, recurring, reports | — | ✅ |
| Ask Opero AI | 20 actions/month to try it | 300 actions/month |
| Backup sync across devices | — | ✅ |

## Plan
- **Phase A — done (3 Dec 2026), no cloud or cost:** payment links + QR, deposits, recurring invoices, expenses and profit, chase list, reports/CSV. Services catalog still to do.
- **Phase B — code for AI capture done; deploy needs approval:** Firebase/Google Cloud project (anonymous auth, `assist` function, Firestore counters) + Gemini API key on a **billed** project with a budget alert (server/ai/README.md); Ask Opero capture/ask/briefing/proposal; receipt scan; Data safety form and privacy policy updated; AI off by default until the user opts in.
- **Phase C:** Pro subscriptions (Paddle/RevenueCat), client portal, sync.
