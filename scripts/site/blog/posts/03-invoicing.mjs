// Invoicing guides. General guidance only — no country-specific tax rates or legal advice.
const D = '2026-12-24';

export default [
  {
    slug: 'what-to-include-on-an-invoice',
    cat: 'invoicing',
    date: D,
    title: 'What to include on an invoice: a complete checklist',
    seoTitle: 'What to Include on an Invoice: Complete Checklist',
    description: 'The details every invoice needs — numbers, dates, parties, line items, totals, tax and payment instructions — plus the extras that get you paid faster.',
    related: ['how-to-write-an-invoice', 'invoice-numbering-best-practices', 'invoice-mistakes-to-avoid'],
    faq: [
      ['Does an invoice need a tax number?', 'If you’re registered for VAT, GST or sales tax, most countries require your registration number on invoices, and sometimes the client’s too. Rules vary — check your tax authority’s guidance.'],
      ['Do I need to include my home address?', 'Many countries expect a business address on invoices. If you work from home and don’t want to show it, ask your tax authority or accountant about alternatives such as a registered business address.'],
    ],
    body: `
An invoice has two jobs: get you paid, and be a clear record for both sides. Miss something and you'll get a "quick question" email instead of a payment. Here's what to include.

## The essentials

1. **The word "Invoice"** at the top — clients' accounts teams sort by document type.
2. **A unique invoice number,** in sequence. See [[invoice-numbering-best-practices]].
3. **Issue date** and **due date** (or payment terms, such as "Due in 14 days").
4. **Your details:** business or trading name, address, email or phone.
5. **Your client's details:** name, company, and billing address if they have one.
6. **Line items:** what you did or supplied, quantity, unit price and line total.
7. **Subtotal, any discount, tax and total.** Show the tax rate and amount separately.
8. **How to pay:** bank details, a payment link, or both.

## If you're registered for tax

If you're registered for VAT, GST or sales tax, your country probably requires extra details: your registration number, the tax rate per line, the tax amount, and sometimes the client's tax number. These rules vary a lot, so check your tax authority's guidance rather than relying on a template.

## Extras that get you paid faster

- **A payment link and QR code.** Clients pay from their phone in seconds.
- **The reference to use** ("Please use INV-0042 as the reference").
- **A PO number** if the client gave you one — large companies often won't pay without it.
- **A short thank-you and a contact** for questions.
- **Your logo,** so the PDF is recognisable in a busy inbox.

## What to leave off

- Your *costs* or margin — keep those private.
- Vague lines like "Work as discussed." Say what the work was.

!cta

## How Opero fills this in for you

Add your business details, logo and tax number once in Opero's Business profile, and your payment instructions and link in Documents & numbering. Every quote and invoice then includes them automatically, with numbering, dates, totals and a QR code for your payment link handled for you.
`,
  },
  {
    slug: 'how-to-write-an-invoice',
    cat: 'invoicing',
    date: D,
    title: 'How to write an invoice, step by step (with an example)',
    seoTitle: 'How to Write an Invoice: Step-by-Step Guide with Example',
    description: 'A plain, step-by-step guide to writing your first or your hundredth invoice — with a worked example and the wording to use when you send it.',
    related: ['what-to-include-on-an-invoice', 'how-to-email-an-invoice', 'first-invoice-as-a-freelancer'],
    faq: [
      ['When should I send an invoice?', 'As soon as the work is delivered, or on the date you agreed (for example at a milestone or month end). Invoices sent promptly tend to be paid sooner.'],
      ['Should I send an invoice as a PDF?', 'Yes, usually. A PDF looks the same on every device and can’t be accidentally edited. Add a short message with the amount, due date and how to pay.'],
    ],
    body: `
Writing an invoice takes five minutes once you know the steps. Here they are, with a worked example.

## Step 1: Start with your details

Your business name, address and contact details, plus your logo if you have one. If you're registered for tax, add your registration number.

## Step 2: Add the client

Their name (and company), and their billing address if they gave you one. Never guess an email or address — ask.

## Step 3: Number and date it

Give it the next number in your sequence, today's date, and a due date. "Due in 14 days" is common for freelancers; some use 7 or 30.

## Step 4: List the work

One line per item, each with a clear description, quantity, unit price and total.

| Description | Qty | Unit price | Total |
|---|---|---|---|
| Logo redesign | 1 | 600.00 | 600.00 |
| Business card layout | 1 | 150.00 | 150.00 |
| Extra revision round | 2 h | 45.00 | 90.00 |

## Step 5: Totals and tax

Subtotal 840.00. If you charge tax, show the rate and amount on their own line, then the total. If you don't charge tax, don't add a tax line.

## Step 6: Tell them how to pay

Bank details and/or a payment link, and the reference to use (the invoice number).

## Step 7: Send it with a short message

> Hi Maya, here's invoice INV-0042 for the logo work — 840.00, due 8 January. You can pay by bank transfer or with the link in the PDF. Thanks!

See [[how-to-email-an-invoice]] and [[how-to-send-an-invoice-on-whatsapp]] for wording.

!cta

## Or say it

In Opero you can say "Invoice Maya: logo redesign 600, business cards 150, two hours revisions at 45" and it builds the same invoice — number, dates and totals included.
`,
  },
  {
    slug: 'invoice-numbering-best-practices',
    cat: 'invoicing',
    date: D,
    title: 'Invoice numbering: formats, rules and what to do when you get it wrong',
    seoTitle: 'Invoice Numbering Best Practices (with examples)',
    description: 'How to number invoices so they’re unique, in order and easy to find — common formats, switching apps, and fixing duplicates or gaps.',
    related: ['what-to-include-on-an-invoice', 'how-to-void-or-correct-an-invoice', 'credit-notes-explained'],
    faq: [
      ['Can I start my invoice numbers at 1001?', 'Many businesses do. What usually matters is that each number is unique and the sequence is consistent. If you’re unsure about your country’s rules, check with your tax authority.'],
      ['What if I skip a number?', 'Note why (for example, a voided invoice) so the gap is explained. Don’t reuse the number for a different invoice.'],
    ],
    body: `
Invoice numbers look trivial until two invoices share one, or your accountant asks where INV-0017 went. A few simple rules avoid both.

## The rules that matter

1. **Unique:** never reuse a number, even for a cancelled invoice.
2. **Sequential:** each new invoice gets the next number.
3. **Consistent:** pick a format and stick to it.

## Common formats

| Format | Example | Good for |
|---|---|---|
| Simple sequence | 0042 | Most freelancers |
| Prefix + sequence | INV-0042 | Separating invoices from quotes (Q-0042) |
| Year + sequence | 2026-0042 | Seeing the year at a glance |
| Client code + sequence | MAYA-007 | Few clients, many invoices each |

## Separate quotes from invoices

Quotes and invoices should have their own sequences (Q-0001, INV-0001). A quote isn't a bill; mixing them causes confusion and gaps.

## Switching apps

Before you switch, note your last number. Start the new app's sequence at the next one so your records stay continuous.

## Fixing mistakes

- **Duplicate numbers:** void one and reissue it with a new number. Keep both records.
- **Wrong details on a sent invoice:** don't edit it silently — see [[how-to-void-or-correct-an-invoice]].

!cta

## How Opero handles it

Opero assigns numbers automatically when you *issue* a document (drafts don't use up numbers), keeps separate sequences for quotes and invoices, and locks issued documents so the record can't drift. Corrections go through void and reissue or duplicate.
`,
  },
  {
    slug: 'how-to-invoice-from-your-phone',
    cat: 'invoicing',
    date: D,
    title: 'How to create and send an invoice from your phone',
    seoTitle: 'How to Invoice From Your Phone (fast, professional)',
    description: 'Send a professional invoice from your phone in minutes: set up once, capture the job, check the PDF and send it on WhatsApp or email.',
    related: ['how-to-send-an-invoice-on-whatsapp', 'voice-invoicing-explained', 'how-to-write-an-invoice'],
    faq: [
      ['Is it professional to send an invoice from my phone?', 'Yes — what matters is the document, not the device. A branded PDF with clear lines, numbering and payment details looks the same whether it came from a phone or a laptop.'],
      ['Can I invoice without internet?', 'With an offline app like Opero you can create the invoice anywhere and send it when you have signal.'],
    ],
    body: `
Most freelancers invoice late because they wait until they're "at the computer". Invoicing from your phone right after the job closes that gap — and money arrives sooner.

## One-time setup (10 minutes)

1. Business name, address and contact details.
2. Logo — a clear PNG works best.
3. Currency and time zone.
4. Payment details: bank details and/or a payment link.
5. Default payment terms (for example, 14 days).

## Each invoice (2 minutes)

1. **Capture the job:** type it, pick saved items, or say it out loud.
2. **Check the lines and total.**
3. **Preview the PDF** — this is exactly what the client sees.
4. **Send** on WhatsApp, email or text with a short message.
5. **Mark it sent** so your follow-ups start counting.

## Tips for typing less

- **Save your common items** (call-out fee, hourly rate, standard packages).
- **Use voice** for multi-line jobs — see [[voice-invoicing-explained]].
- **Turn quotes into invoices** instead of starting from scratch.

!cta

## After you send

Set a reminder for the due date. If it passes, send a friendly nudge the same day — see [[how-to-follow-up-on-unpaid-invoices]].
`,
  },
  {
    slug: 'invoice-vs-receipt',
    cat: 'invoicing',
    date: D,
    title: 'Invoice vs receipt: what’s the difference and when to send each',
    seoTitle: 'Invoice vs Receipt: Differences Explained',
    description: 'An invoice asks for payment; a receipt confirms you were paid. When to send each, what to put on them, and how to handle part payments.',
    related: ['what-to-include-on-an-invoice', 'partial-payments-explained', 'invoice-vs-quote-vs-estimate'],
    faq: [
      ['Can a paid invoice act as a receipt?', 'Often, yes: an invoice marked “Paid” with the payment date and amount is accepted by many clients as proof of payment. Some clients or tax systems want a separate receipt — ask if unsure.'],
      ['Do I need to send a receipt for every payment?', 'Not always, but it’s good practice when a client pays in cash, pays a deposit, or asks for one.'],
    ],
    body: `
**An invoice** says: here's what you owe me, and by when. **A receipt** says: thanks, I've received your payment.

## Side by side

| | Invoice | Receipt |
|---|---|---|
| Sent | Before payment | After payment |
| Purpose | Request payment | Confirm payment |
| Key details | Amount due, due date, how to pay | Amount paid, date, method, what it was for |
| Number | Invoice number | Usually references the invoice number |

## Part payments and deposits

When a client pays part of an invoice, the invoice stays open with a balance due. Record the payment, and if they want proof, send a receipt or the updated invoice showing "Paid" and "Balance due". See [[partial-payments-explained]].

## A simple approach

Many freelancers send the invoice marked **PAID** (with date and amount) as the receipt. It keeps one document per job and is easy to find later.

!cta

## In Opero

Record a payment and the invoice updates: part-paid invoices show the balance due, fully paid invoices can carry a PAID stamp, and every payment is listed with its date and method.
`,
  },
  {
    slug: 'proforma-invoice-explained',
    cat: 'invoicing',
    date: D,
    title: 'What is a proforma invoice, and when should you use one?',
    seoTitle: 'Proforma Invoice Explained (vs quote and invoice)',
    description: 'A proforma invoice previews a sale before it happens. How it differs from a quote and a final invoice, and when freelancers actually need one.',
    related: ['invoice-vs-quote-vs-estimate', 'deposits-explained', 'what-to-include-on-an-invoice'],
    faq: [
      ['Is a proforma invoice a real invoice?', 'Generally no — it’s a preview or a request for advance payment, not a tax invoice. When the sale happens, you issue a normal invoice.'],
      ['Should a proforma have an invoice number?', 'Usually it has its own reference, separate from your invoice sequence, so your invoice numbers stay unbroken.'],
    ],
    body: `
A **proforma invoice** is a document that looks like an invoice but is sent *before* the work or sale, to show exactly what will be billed. Clients use it to get budget approval or to pay in advance.

## Proforma vs quote vs invoice

| | Quote | Proforma | Invoice |
|---|---|---|---|
| When | Before agreement | After agreement, before delivery | After delivery (or per terms) |
| Purpose | Offer a price | Preview the final bill / request advance payment | Request payment |
| Binding? | An offer the client accepts | A commitment to the stated terms | A bill |

## When freelancers use one

- A client's finance team needs a document to release a **prepayment**.
- International work where the client needs paperwork for a **bank transfer**.
- Large jobs where you ask for **payment upfront**.

## Do you need one?

Often a **quote with a deposit** does the same job more simply: the client accepts the quote, pays the deposit, and you invoice the balance later. See [[deposits-explained]].

!cta
`,
  },
  {
    slug: 'how-to-void-or-correct-an-invoice',
    cat: 'invoicing',
    date: D,
    title: 'Made a mistake on an invoice? How to correct it properly',
    seoTitle: 'How to Correct or Void an Invoice (the right way)',
    description: 'Wrong amount, wrong client, wrong date? Why you shouldn’t silently edit a sent invoice, and how to void, reissue or credit it instead.',
    related: ['credit-notes-explained', 'invoice-numbering-best-practices', 'invoice-mistakes-to-avoid'],
    faq: [
      ['Can I just edit and resend the invoice?', 'If it hasn’t been sent, yes — it’s still a draft. Once it’s been sent, editing it in place means you and the client hold different versions of the same number. Void and reissue, or issue a credit note.'],
      ['What should I tell the client?', 'A short note: “I spotted an error on INV-0042, so I’ve cancelled it and attached INV-0043 instead. Sorry for the mix-up.”'],
    ],
    body: `
Everyone sends a wrong invoice eventually. The fix is simple, as long as you don't quietly change a document the client already has.

## Why not just edit it?

Once sent, an invoice is a record your client may have already entered into their books. If you change it and keep the same number, there are now two different "INV-0042"s. That causes confusion and, in some countries, problems with tax records.

## The three clean fixes

1. **Not sent yet?** It's a draft — edit freely.
2. **Sent, small mistake, not paid:** *void* it (mark it cancelled, keep the record) and issue a **new invoice** with a new number. Tell the client which one replaces which.
3. **Sent and you need to reduce it, or it's been paid:** issue a **credit note** for the difference — see [[credit-notes-explained]].

## What to say

> Hi Sam, I spotted an error on INV-0042 (the date was wrong). I've cancelled it — please use INV-0043 attached instead. Sorry for the mix-up!

!cta

## In Opero

Issued documents are locked, so your records can't drift. To fix one, **Void** it (it stays in your records marked VOID and the number is never reused) and use **Duplicate as new draft** to issue a corrected copy with a new number.
`,
  },
  {
    slug: 'credit-notes-explained',
    cat: 'invoicing',
    date: D,
    title: 'Credit notes explained: refunds, discounts and corrections',
    seoTitle: 'Credit Notes Explained: when and how to issue one',
    description: 'A credit note reduces what a client owes on an invoice you’ve already sent. When to use one, what it contains, and how it differs from a refund.',
    related: ['how-to-void-or-correct-an-invoice', 'what-to-include-on-an-invoice', 'invoice-numbering-best-practices'],
    faq: [
      ['Is a credit note the same as a refund?', 'No. A credit note reduces the amount owed on paper. If the client already paid, you may then refund the money or keep it as credit against a future invoice — whichever you agree.'],
      ['Does a credit note need its own number?', 'Yes, usually from its own sequence (for example CN-0001), and it should reference the original invoice number.'],
    ],
    body: `
A **credit note** is a document that cancels all or part of an invoice you've already issued. Think of it as a negative invoice.

## When to issue one

- You overcharged, or charged for something you didn't deliver.
- You agreed a discount after invoicing.
- The client returned goods or cancelled part of the work.
- You need to correct an invoice that's already been paid or recorded.

## What it contains

- "Credit note" and its own number.
- The **original invoice number** it relates to.
- Date, your details and the client's details.
- What's being credited, with amounts (and tax, if the original had tax).
- The total credited.

## Credit note vs void and reissue

If the invoice hasn't been paid and the client hasn't processed it, voiding and reissuing is often simpler. Larger clients and tax-registered businesses tend to prefer credit notes for anything already in their books. See [[how-to-void-or-correct-an-invoice]].

!cta
`,
  },
  {
    slug: 'recurring-invoices-explained',
    cat: 'invoicing',
    date: D,
    title: 'Recurring invoices: how to bill retainers and regular work',
    seoTitle: 'Recurring Invoices Explained (retainers, subscriptions)',
    description: 'Monthly retainers, cleaning contracts and maintenance plans: how recurring invoices work, what to check each time, and how to set them up.',
    related: ['retainer-agreements-for-freelancers', 'payment-terms-explained', 'how-to-follow-up-on-unpaid-invoices'],
    faq: [
      ['Should recurring invoices be sent automatically?', 'Some tools send them without you. Many freelancers prefer the app to prepare a draft on the date so they can check it first — especially if hours or extras vary month to month.'],
      ['What date should a retainer invoice go out?', 'The date you agreed — commonly the 1st of the month for work in advance, or month end for work done.'],
    ],
    body: `
If you bill the same client the same way every week or month — a retainer, a cleaning contract, a maintenance plan — recurring invoices save you from rebuilding the same invoice each time.

## How they work

You set up a template invoice with the client, lines, amount and schedule (weekly, monthly, quarterly). On each date, a new invoice is created with the next number and today's dates.

## Send automatically, or draft and check?

- **Automatic** suits fixed fees that never change.
- **Draft and check** suits work where hours, materials or extras vary.

Opero creates a **draft** on each date so you can glance at it, adjust if needed, and send.

## What to check each time

1. Hours or quantities that changed.
2. Any extras agreed during the month.
3. The client's details (new address, new contact, new PO number).
4. Your payment link still works.

## Agree it in writing first

A retainer works best with a short agreement covering what's included, the fee, the billing date and the payment terms. See [[retainer-agreements-for-freelancers]].

!cta
`,
  },
  {
    slug: 'how-to-invoice-in-another-currency',
    cat: 'invoicing',
    date: D,
    title: 'Invoicing international clients in another currency',
    seoTitle: 'How to Invoice International Clients in Another Currency',
    description: 'Which currency to invoice in, how to show it clearly, exchange-rate risk, and how to get paid cheaply from abroad — a practical guide for freelancers.',
    related: ['payment-methods-for-freelancers', 'what-to-include-on-an-invoice', 'invoice-in-another-language'],
    faq: [
      ['Should I invoice in my currency or the client’s?', 'Invoicing in your own currency moves exchange-rate risk to the client; invoicing in theirs can make you easier to buy from. Agree it before you start and write it on the quote.'],
      ['How do I avoid high fees on international payments?', 'Compare options: international bank transfer, a multi-currency account, or a payment link. Fees and exchange-rate margins differ a lot between providers — check what each charges for your route.'],
    ],
    body: `
Working with clients abroad is common now. The invoice itself isn't hard — the decisions around it are.

## 1. Pick the currency (and agree it upfront)

| Invoice in… | You get | Risk |
|---|---|---|
| Your currency | Exactly what you invoiced | Client bears exchange-rate changes |
| Client's currency | A price that's easy for them to approve | You bear exchange-rate changes |

Write the currency on the quote, not just the invoice.

## 2. Show it unambiguously

Use the three-letter currency code (USD, EUR, GBP, AUD, CAD) rather than just "$" — many currencies share symbols.

## 3. Choose how they'll pay

- **International bank transfer** — familiar, but fees and delays vary.
- **Multi-currency accounts** — receive like a local, often cheaper.
- **Payment links** — fast for the client; check the fees.

See [[payment-methods-for-freelancers]].

## 4. Keep totals separate

Never add invoices in different currencies together. 500 EUR + 500 USD isn't 1,000 of anything.

## 5. Language

If your client's accounts team works in another language, a translated invoice can speed things up. See [[invoice-in-another-language]].

!cta

## In Opero

Each document has its own currency (any ISO currency, including those with zero or three decimals), and totals are always grouped by currency — never mixed.
`,
  },
  {
    slug: 'how-to-add-tax-to-an-invoice',
    cat: 'invoicing',
    date: D,
    title: 'How to show tax on an invoice (VAT, GST or sales tax)',
    seoTitle: 'How to Add VAT, GST or Sales Tax to an Invoice',
    description: 'How to display tax clearly on invoices — per-line rates, tax-inclusive vs exclusive prices, mixed rates and zero-rated work — without giving tax advice.',
    related: ['what-to-include-on-an-invoice', 'line-discounts-vs-invoice-discounts', 'how-to-invoice-in-another-currency'],
    faq: [
      ['Should I charge VAT or sales tax?', 'That depends on where you are, what you sell, who your client is and whether you’re registered. Your tax authority or an accountant is the right source; an invoice app can only show the rate you enter.'],
      ['What does “tax inclusive” mean?', 'The prices you show already include tax. The invoice then shows how much of the total is tax. “Tax exclusive” means tax is added on top of the prices.'],
    ],
    body: `
This guide is about *showing* tax clearly — not about whether you should charge it or which rate applies. Those depend on your country and situation; check your tax authority's guidance or ask an accountant.

## The basics of a clear tax display

1. **Label it** with the right name: VAT, GST, HST, sales tax.
2. **Show the rate** (for example 20%) and the **amount**.
3. **Show subtotal, tax and total** on separate lines.
4. **Include your tax registration number** if you're registered.

## Inclusive vs exclusive prices

| | Exclusive | Inclusive |
|---|---|---|
| Line price | 100.00 | 120.00 |
| Tax line | + 20.00 | of which tax 20.00 |
| Total | 120.00 | 120.00 |

Consumers often expect inclusive prices; businesses often expect exclusive. Be consistent and say which you use.

## Mixed rates

Some jobs mix items taxed at different rates (or not taxed). Set the rate per line and show each rate's total.

## Rounding

Tax is usually calculated per line or on the total — and the two can differ by a cent. Pick one method and use it consistently. Good invoicing software calculates in whole cents, not floating-point maths, so totals always add up.

!cta

## In Opero

Name your tax number (VAT, GST, sales tax) in Business profile and set a default tax rate in Documents & numbering; adjust the rate per line when needed. Opero never guesses a tax rate for you.
`,
  },
  {
    slug: 'line-discounts-vs-invoice-discounts',
    cat: 'invoicing',
    date: D,
    title: 'Discounts on invoices: per line or on the total?',
    seoTitle: 'How to Show a Discount on an Invoice (line vs total)',
    description: 'How to show discounts clearly — on one line or the whole invoice, percentage or fixed — and how discounts interact with tax and deposits.',
    related: ['how-to-add-tax-to-an-invoice', 'how-to-price-your-services', 'what-to-include-on-an-invoice'],
    faq: [
      ['Should I show the full price and then the discount?', 'Yes. Showing the full price and the discount separately reminds the client what the work is normally worth and makes future pricing conversations easier.'],
      ['Is a discount applied before or after tax?', 'Usually before: tax is calculated on the discounted price. Check your local rules if you’re unsure.'],
    ],
    body: `
A discount that's hidden inside a lower price is forgotten. A discount that's *shown* is appreciated — and reminds the client what your work normally costs.

## Two ways to discount

| | Line discount | Invoice discount |
|---|---|---|
| Use for | One item ("10% off materials") | The whole job ("returning client 5%") |
| Shows as | On that line | Between subtotal and tax |

## Percentage or fixed amount?

- **Percentage** feels proportional on larger jobs.
- **Fixed amount** is clearer on small jobs ("50 off").

## Discounts, tax and deposits

1. Apply the discount.
2. Calculate tax on the discounted amount (in most systems).
3. Calculate any deposit on the final total.

## When not to discount

If you discount to win every job, you train clients to expect it. Consider adding value instead (an extra revision, a free call-out) — see [[how-to-price-your-services]].

!cta

## In Opero

Add a percentage or fixed discount to any line, plus shipping or delivery if needed. Totals, tax and deposits are calculated in whole cents.
`,
  },
  {
    slug: 'how-to-send-an-invoice-on-whatsapp',
    cat: 'invoicing',
    date: D,
    title: 'How to send an invoice on WhatsApp (with message templates)',
    seoTitle: 'How to Send an Invoice on WhatsApp (templates included)',
    description: 'Clients often reply faster on WhatsApp than email. How to send a PDF invoice on WhatsApp professionally, with ready-to-use message wording.',
    related: ['how-to-email-an-invoice', 'how-to-follow-up-on-unpaid-invoices', 'payment-reminder-message-templates'],
    faq: [
      ['Is it professional to send invoices on WhatsApp?', 'If that’s how you and the client already talk, yes. Send a proper PDF (not a photo of a document) with a short, clear message.'],
      ['Can I use WhatsApp Business?', 'Yes. Opero lists WhatsApp and WhatsApp Business separately so the PDF goes from the account you use for work.'],
    ],
    body: `
For many freelancers and tradespeople, WhatsApp *is* the client relationship. Sending the invoice there means it's seen — usually within minutes.

## Do it properly

1. **Send a PDF,** not a screenshot. PDFs keep the layout and can be forwarded to accounts.
2. **Add a short message** with the amount, due date and how to pay.
3. **Use your business account** if you have WhatsApp Business.
4. **Keep the chat tidy:** one message with the PDF, not five.

## Message templates

**New invoice**

> Hi Maya, here's invoice INV-0042 for the logo work: 840.00, due 8 Jan. You can pay by bank transfer or with the link in the PDF. Thanks!

**Quote**

> Hi Sam, here's the quote for the bathroom (Q-0019): 2,450.00 including materials, valid for 30 days. A 30% deposit confirms your dates. Any questions, just ask.

**Gentle reminder**

> Hi Maya, just a reminder that INV-0042 (840.00) was due yesterday. The payment link is in the PDF above. Thanks!

More wording: [[payment-reminder-message-templates]].

!cta

## In Opero

Tap **Send**, choose WhatsApp or WhatsApp Business, and Opero attaches the PDF with an editable message that already includes the amount, due date and payment link. You press send in WhatsApp — Opero never sends anything on its own, and only marks the invoice sent when you confirm.
`,
  },
  {
    slug: 'how-to-email-an-invoice',
    cat: 'invoicing',
    date: D,
    title: 'How to email an invoice: subject lines and wording that get paid',
    seoTitle: 'How to Email an Invoice: Subject Lines and Templates',
    description: 'Subject lines, body text and attachments that make invoice emails easy to process — plus what to do when a client’s accounts team is involved.',
    related: ['how-to-send-an-invoice-on-whatsapp', 'payment-reminder-message-templates', 'what-to-include-on-an-invoice'],
    faq: [
      ['What subject line should I use?', 'Put the document, number, amount and your name in it: “Invoice INV-0042 — 840.00 — Northlight Studio”. Accounts teams search by number.'],
      ['Who should I send the invoice to?', 'Ask when you agree the job. Larger clients often have an accounts-payable address; send it there and copy your contact.'],
    ],
    body: `
An invoice email has one job: make it effortless to pay you. That means the right person, a searchable subject line, the PDF attached, and the essentials in the body.

## Subject line formula

**Invoice [number] — [amount] — [your business]**

> Invoice INV-0042 — 840.00 EUR — Northlight Studio

## Body template

> Hi Maya,
>
> Please find attached invoice INV-0042 for the logo redesign (840.00 EUR), due on 8 January.
>
> You can pay by bank transfer (details in the PDF) or with this link: [payment link].
>
> Thanks again — it was a pleasure working on this.
>
> Alex

## Checklist before you hit send

- PDF attached (not a link that might expire).
- The right recipient — accounts-payable if the client has one.
- PO number on the invoice if they gave you one.
- Payment link works.

!cta

## In Opero

Choose **Email** when sending: Opero opens your own email app with the PDF attached and the subject and message filled in. You can edit anything before sending.
`,
  },
  {
    slug: 'first-invoice-as-a-freelancer',
    cat: 'invoicing',
    date: D,
    title: 'Your first invoice as a freelancer: everything to sort out first',
    seoTitle: 'Your First Freelance Invoice: a Beginner’s Guide',
    description: 'Sending your first freelance invoice? What to decide before you send it — business name, payment terms, how to get paid, records — explained simply.',
    related: ['how-to-write-an-invoice', 'payment-terms-explained', 'what-records-to-keep-as-a-freelancer'],
    faq: [
      ['Do I need a registered business to send an invoice?', 'In many countries you can invoice as an individual or sole trader under your own name. Registration and tax rules vary — check your local guidance once you start earning.'],
      ['What should my first invoice number be?', 'Anything sensible and consistent, for example INV-0001 or 2026-001. What matters is that each number is unique and the sequence continues.'],
    ],
    body: `
Your first client said yes. Congratulations! Before you send the invoice, take twenty minutes to set things up so every invoice after this one is easy.

## 1. Decide what you're called

Your own name or a trading name. Use it consistently on invoices, email and your bank account if possible.

## 2. Decide how you'll be paid

Bank transfer is cheapest for many people; a payment link is easiest for clients. Offer one or both. See [[payment-methods-for-freelancers]].

## 3. Set your payment terms

"Due in 14 days" is a common default. Write it on your quote so it's agreed before the work. See [[payment-terms-explained]].

## 4. Pick a numbering format

INV-0001 is fine. See [[invoice-numbering-best-practices]].

## 5. Make it look like a business

Add a simple logo (even just your name in a clean font), your contact details and a consistent template.

## 6. Keep records from day one

Save every invoice and note every payment. Future you, at tax time, will be grateful. See [[what-records-to-keep-as-a-freelancer]].

## 7. Send it promptly

Invoice the day you deliver. The longer you wait, the longer you wait to be paid.

!cta
`,
  },
  {
    slug: 'invoice-mistakes-to-avoid',
    cat: 'invoicing',
    date: D,
    title: '12 invoice mistakes that delay payment (and how to avoid them)',
    seoTitle: '12 Invoice Mistakes That Delay Payment',
    description: 'Missing PO numbers, vague descriptions, wrong recipients, no due date: the common invoice mistakes that slow payments down and the simple fixes.',
    related: ['what-to-include-on-an-invoice', 'how-to-follow-up-on-unpaid-invoices', 'how-to-get-paid-faster'],
    faq: [
      ['What’s the most common reason invoices are paid late?', 'Often it’s not refusal — it’s friction: the invoice went to the wrong person, lacked a PO number, or had no clear due date or payment method.'],
      ['Should I add late fees to my invoices?', 'Only if they were agreed in your terms before the work. Check what your local law allows, and consider whether a polite, prompt reminder will work better.'],
    ],
    body: `
Late payments are often caused by small, fixable things on the invoice itself. Here are the twelve we see most.

1. **No due date.** "Payable on receipt" is easy to ignore; give a date.
2. **Sent to the wrong person.** Ask who processes invoices when you agree the job.
3. **Missing PO number.** Many companies can't pay without one.
4. **Vague descriptions.** "Design work" invites questions; "Homepage design, 2 revisions" doesn't.
5. **Wrong or old client details.** Check name and address every time.
6. **No payment instructions.** Make paying obvious: bank details, a link, or both.
7. **Maths that doesn't add up.** Let software calculate totals.
8. **Duplicate numbers.** Use automatic numbering.
9. **Invoicing late.** Invoice the day you finish.
10. **No follow-up.** A polite reminder on the due date works wonders.
11. **Editing a sent invoice.** Void and reissue instead — see [[how-to-void-or-correct-an-invoice]].
12. **Only one way to pay.** Offer a second method for clients who prefer it.

!cta

Next: [[how-to-get-paid-faster]].
`,
  },
  {
    slug: 'invoice-in-another-language',
    cat: 'invoicing',
    date: D,
    title: 'Sending invoices in your client’s language',
    seoTitle: 'Invoices in Other Languages: a guide for freelancers',
    description: 'When a translated invoice helps, what to translate (and what not to), and how to keep numbers, dates and currency clear for international clients.',
    related: ['how-to-invoice-in-another-currency', 'what-to-include-on-an-invoice', 'how-to-email-an-invoice'],
    faq: [
      ['Which languages does Opero support on PDFs?', 'Opero can print documents with headings and labels in eight languages on Pro (English on Free). Your own item descriptions stay exactly as you write them.'],
      ['Should I translate item descriptions?', 'If your client’s accounts team will read them, yes — or write them in a shared language. Keep product or service names consistent across documents.'],
    ],
    body: `
If your client's accounts team works in another language, an invoice they can read immediately is an invoice that gets processed faster.

## What to translate

- **Headings and labels:** "Invoice", "Due date", "Subtotal", "Total", "Balance due".
- **Your payment instructions.**
- **Item descriptions,** where it helps.

## What to keep the same

- Invoice number and reference.
- Amounts and the currency code.
- Your legal business name.

## Dates and numbers

Write dates unambiguously (for example "8 January 2027" rather than 08/01/27) and use the currency code. Decimal separators differ between countries; a clear layout avoids confusion.

!cta

## In Opero

Choose a PDF language per document, or set a default for new documents. Labels, headings and the PAID stamp are translated; your own text isn't changed.
`,
  },
];
