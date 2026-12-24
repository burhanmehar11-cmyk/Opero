# Product — Opero

## Positioning
Opero is a voice-first business assistant for freelancers, consultants and solo service-business owners. It turns everyday spoken or typed instructions into organised customer records, tasks, reminders, quotes, invoices and draft communications — **with human approval for every write**. Promise: *less admin, more time for customers.*

Initial market: English-speaking freelancers and small service businesses; US/UK proposed launch markets; international currencies and time zones from day one.

Not a generic chatbot, full accounting platform or enterprise CRM.

## Competitor research (December 2026)
Research used web search on 1 Dec 2026. Results came largely from third-party listings (G2, Capterra, Software Advice, TechRadar, Microsoft Marketplace) rather than vendors' own sites, which could not be fetched from the build environment. **Treat feature claims as unverified until checked on official sites.** No competitor MRR is assumed.

| | Voice-first invoicing ("Voiczer") | Jobber | Cora / "HeyCora" | Bliro | **Opero** |
|---|---|---|---|---|---|
| What we could verify | No product found under the name "Voiczer". Similar products exist: VoiceInvoice, VoiceInvoicer (iOS), Invoicely AI, Closure Billing — voice/natural-language invoice creation, sharing, payment tracking, reminders | Field-service platform: quotes, scheduling, invoicing, client hub/online payments, mobile app. Plans reported from ~$39–$49/mo (Core) up to ~$599/mo; sources conflict | No product found under "HeyCora". Several unrelated "Cora" products: a Gmail triage/reply assistant; a service-business workspace (leads, clients, workflows); an AI sales rep | AI sales assistant for field teams: joins meetings/visits, transcribes, produces summaries, visit reports, action items and CRM updates (Salesforce, HubSpot, SAP, Teams, Zoom) | |
| Target user | Solo freelancers | Home/field service teams | Founders, small teams | B2B field sales teams | Solo freelancers & service owners |
| Capture | Voice → invoice | Forms | Email/inbox | Meeting audio | Voice or text → multi-action preview |
| Quotes + invoices | Invoices (some quotes) | Yes | No / limited | No | Yes, linked, immutable once issued |
| Tasks & reminders | Payment reminders | Scheduling/jobs | Email follow-ups | Action items | Tasks + local reminders tied to customers/docs |
| Offline / local-first | Unknown | Cloud | Cloud | Cloud | **Yes — no account needed** |
| Autonomy | Some auto-reminders | Automations | Drafts replies | Auto CRM updates | **Never sends or writes without confirmation** |
| Price signal | Freemium apps | $$–$$$$ | Varies | Enterprise | Free + Pro $9.99/mo or $79.99/yr (D-036) |

Sources: [VoiceInvoicer (App Store)](https://apps.apple.com/app/id6759246463), [VoiceInvoice (G2)](https://www.g2.com/products/voiceinvoice/reviews), [Invoicely AI](https://apps.apple.com/app/id6767138733), [Closure Billing](https://apps.apple.com/app/id6758692643), [Jobber (TechRadar)](https://www.techradar.com/pro/software-services/jobber-crm-review), [Jobber (Software Advice)](https://www.softwareadvice.com/field-service-management/jobber-profile/), [Cora (Capterra)](https://www.capterra.com.au/software/1113945/Cora), [Bliro (Microsoft Marketplace)](https://marketplace.microsoft.com/en-us/product/bliro.bliro).

### Gaps Opero targets
1. **Compound capture with a reviewable preview.** One sentence → customer + quote + follow-up reminder, each editable, committed atomically. Competitors mostly map one utterance to one invoice.
2. **Trust by design.** No auto-sending, no invented details, explicit assumptions ("$ read as CAD", "No time given — 9:00").
3. **Works with zero setup.** No account, offline, no AI subscription. Many AI tools need cloud accounts and paid models.
4. **Follow-through, not just documents.** Tasks and reminders linked to the quote/customer they came from; Today screen shows real receivables by currency.
5. **Right-sized.** Lighter than Jobber's field-service suite; more structured than an email assistant.

Original workflows: the capture → preview → confirm → receipt/undo loop, follow-up tasks auto-linked to the document drafted in the same sentence, and the "Needs attention" Today view. No competitor assets, copy or screens were referenced.

### Update — 2 Dec 2026 (pricing signals via web search)
Direct page fetches from this build environment are blocked, so these come from search results (vendor pages and review sites); figures conflict by region and date.
- **Voice invoicing apps** ("Voiczer" did not surface in search; the founder's guide cites voiczer.com — not independently verified): VoiceInvoicer shows a free tier of 3 invoices/month and Pro around $9.99/month or $59.99–79.99/year; it has a *transcript preview before the invoice is generated*. Voice Invoice for Contractors: free 3/month with watermark, $7.99/month. [VoiceInvoicer](https://apps.apple.com/us/app/voiceinvoicer-ai-invoice/id6759246463) · [Voice Invoice for Contractors](https://apps.apple.com/us/app/voice-invoice-for-contractors/id6752118858)
- **Joist**: Basics ~$8–10/month, Pro ~$14–17/month, Elite ~$27–34/month; single-user estimates/invoices/payments. [PricingSaaS](https://pricingsaas.com/companies/joist) · [Capterra](https://capterra.com/p/230138/Joist/pricing/)
- **Jobber**: Core from ~$21–49/month depending on region/billing; Connect/Grow ~$89–199/month. [G2](https://www.g2.com/products/jobber/pricing) · [Jobber CA](https://www.getjobber.com/ca/pricing/)
- **Cora (heycora.in)**: Voice-to-Scope advertised as free forever (1,000 monthly operations, INR pricing with GST); paid tiers not found. [Voice-to-Scope](https://heycora.in/features/voice-to-scope/)
- **Implication for Opero:** a $14.99/month Pro sits above voice-invoice apps (~$8–10) and at Joist Pro level. Opero must justify it with the compound capture → review → quote + follow-up loop, exact money and offline reliability; consider testing a lower monthly price or an annual-first offer.

## Name check (not legal clearance)
- App Store / Google Play search (via web search, 1 Dec 2026): no app named exactly "Opero" found. Nearby marks: **Opera** (browser, Opera Norway AS — large, well-known brand; phonetic similarity is a real risk to evaluate), **Opervo** (Google Play developer, purpose unknown).
- Trademark databases (USPTO, UKIPO, EUIPO) and domains were **not** searched — the build environment cannot reach them. **Founder action:** run a professional trademark search in classes 9 and 42 (and 35/36 if relevant) in the US, UK and EU, and check domain availability, before registering bundle IDs or spending on brand.
- Package / bundle identifier: `app.operopro` (founder decision, 2 Dec 2026).

## Requirements (P0, this release)
Implemented and tracked in [PROGRESS.md](PROGRESS.md): onboarding without account; guest local workspace; business profile; Today dashboard; typed + voice capture; structured preview and confirmation; customers; tasks and reminders; quotes; invoices with PDF sharing; manual payment status; notes and search; email drafts; settings, privacy, data deletion; entitlement model; offline manual workflows; accessible empty/loading/error states.

Deferred (need approval or later phases): optional cloud auth & sync (Supabase), live subscriptions (RevenueCat), optional AI provider. See [ROADMAP.md](../ROADMAP.md).

## Pricing hypotheses (not validated)
| Plan | Price | Limits |
|---|---|---|
| Free | $0 | 10 active customers, 5 issued documents/month, unlimited drafts/tasks/notes, export always |
| Pro | $9.99/mo or $79.99/yr (D-036, 8 Dec 2026) | Unlimited customers & documents, payment links, deposits, recurring, reports, AI 300 captures/month |
| Business | $29.99/mo (deferred) | Only once team/integration value exists |

Limits are configurable in `src/features/billing/plans.ts` and enforced from v8 (D-049) only in builds that can sell Pro through Google Play (`limitsEnforced()`); everywhere else they stay off. Existing records and export are never locked.

## Success hypothesis & metrics
Users can create a useful quote and reminder in under one minute after onboarding — to be validated with real usability tests. Planned privacy-safe events (not implemented; no analytics SDK is installed): onboarding_completed, capture_confirmed (action counts only), first_customer, first_pdf_shared, paywall_viewed, purchase_*. Never include names, amounts, transcripts or email content.
