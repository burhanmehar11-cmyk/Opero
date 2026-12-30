// Using Opero. Must match the app exactly (labels checked against src/ on 24 Dec 2026).
const D = '2026-12-24';

export default [
  {
    slug: 'voice-invoicing-explained',
    cat: 'opero',
    date: D,
    title: 'Voice invoicing: how to create quotes and invoices by speaking',
    seoTitle: 'Voice Invoicing: create invoices by speaking (Opero)',
    description: 'Say what you agreed with a client and Opero drafts the quote or invoice. How voice capture works, what to say, and how Opero checks the result.',
    related: ['getting-started-with-opero', 'how-to-invoice-from-your-phone', 'how-to-quote-a-job'],
    faq: [
      ['Does voice capture need the internet?', 'Opero understands your words on the phone itself. Turning speech into text uses your phone’s speech recognition — on the device where supported, otherwise by Google or Apple. Typed capture always works offline.'],
      ['Will Opero send anything without asking me?', 'No. Opero drafts a proposal and shows it to you. Nothing is saved until you confirm, and nothing is sent until you choose an app and press send yourself.'],
    ],
    body: `
Typing line items on a phone is slow and fiddly — which is why invoices get put off until the evening. Voice capture lets you describe the job the way you'd tell a colleague.

## How it works

1. Tap **Capture** and speak (or type).
2. Opero turns your words into a proposal: the customer, quote or invoice, the job with its price (or hours × rate), and any reminder.
3. You review it. Anything Opero couldn't work out is left empty and shown as missing — it never guesses an email, phone number or tax rate.
4. Confirm, and the draft is created.

## What to say

> "Quote Maya 600 dollars for a logo refresh and remind me Friday at 10 to follow up."

> "Invoice Helen 3 hours at 55 dollars for shelves and door repairs."

> "Remind me to call Omar on Friday at 10."

## Tips

- Say the **customer's name** first.
- Say **"quote"** or **"invoice"**.
- Give **quantities and units**: "three days at 280", "two hours at 45".
- **One job per sentence.** Opero creates one line from what you say; add more lines, discounts or a deposit in the editor.
- Say the **currency** ("dollars", "pounds") so Opero doesn't have to assume it.

## Optional: Opero AI

For long or messy instructions there's an optional AI helper, off by default. When it's on, only the text of your capture is sent to be understood, and Opero checks the result against your own words. Everything works without it.

!cta
`,
  },
  {
    slug: 'getting-started-with-opero',
    cat: 'opero',
    date: D,
    title: 'Getting started with Opero: your first quote in five minutes',
    seoTitle: 'Getting Started with Opero (first quote in 5 minutes)',
    description: 'Set up your business profile, logo and payment details, then send your first quote or invoice from your phone — step by step.',
    related: ['voice-invoicing-explained', 'opero-templates-and-branding', 'opero-backup-and-restore'],
    faq: [
      ['Do I need an account to use Opero?', 'No. Install it from Google Play and start. Your records are stored on your phone.'],
      ['Is Opero free?', 'Opero has a free plan. Opero Pro is US$9.99 a month or US$79.99 a year, bought through Google Play. See the pricing page for what each includes.'],
    ],
    body: `
## 1. Install and open

Get Opero from Google Play. No account, no email confirmation — you're straight in.

## 2. Business profile

**More → Business profile:** business name, your name, address, email, phone, website and tax number if you have one. Add your **logo** here too.

## 3. Documents & numbering

**More → Documents & numbering:** invoice and quote prefixes, payment terms, how long quotes are valid, default tax rate, payment instructions and your payment link.

## 4. Pick a template

Choose a look and accent colour for your PDFs. Six templates are free; all 24 come with Pro.

## 5. Your first quote

Tap **Capture** and say or type the job. Check the draft, preview the PDF, and tap **Send** to share it on WhatsApp, email or another app.

## 6. When it's accepted

Mark it accepted, then **Create invoice** — the lines are copied into a draft invoice.

## 7. Get paid

Record payments as they arrive. Overdue invoices appear in **Get paid** with a ready reminder.

## 8. Back up

**More → Data & backup** — export a backup regularly and keep it somewhere safe. See [[opero-backup-and-restore]].

!cta
`,
  },
  {
    slug: 'opero-templates-and-branding',
    cat: 'opero',
    date: D,
    title: 'Branding your invoices: templates, logo, colours and signatures in Opero',
    seoTitle: 'Invoice Templates and Branding in Opero',
    description: 'Make every quote and invoice look like your business: choose from 24 templates, add your logo, accent colour, signature and a PAID stamp.',
    related: ['getting-started-with-opero', 'what-to-include-on-an-invoice', 'invoice-in-another-language'],
    faq: [
      ['How many templates are free?', 'Six templates are free. Opero Pro unlocks all 24 plus your own accent colours.'],
      ['Do old invoices change if I switch template?', 'No. Issued documents keep the look they were issued with, so your records never change.'],
    ],
    body: `
Clients judge a business partly by its paperwork. A consistent, branded PDF makes you look established — and makes your invoice easy to spot in a crowded inbox.

## What you can customise

- **Template:** 24 layouts, from classic to modern (6 free).
- **Accent colour:** match your brand (Pro).
- **Logo:** shown on every document.
- **Signature:** draw it once; a signature from a photo and client signatures are Pro.
- **PAID stamp** on settled invoices.
- **Document language** for labels and headings (8 languages on Pro).
- **Footer text,** such as terms or a thank-you.

## Issued documents keep their look

When you issue a document, its template and details are frozen. Changing your template later won't alter invoices you've already sent.

!cta
`,
  },
  {
    slug: 'opero-get-paid-list',
    cat: 'opero',
    date: D,
    title: 'The Get paid list: chasing invoices without the awkwardness',
    seoTitle: 'Chase Unpaid Invoices with Opero’s Get Paid List',
    description: 'Opero’s Get paid list shows who owes you, oldest first, with a ready reminder for WhatsApp, email or text. Here’s how to use it.',
    related: ['how-to-follow-up-on-unpaid-invoices', 'payment-reminder-message-templates', 'how-to-get-paid-faster'],
    faq: [
      ['Does Opero send reminders automatically?', 'No. Opero prepares the reminder; you choose the app and press send. You stay in control of every message your clients receive.'],
      ['Can I get alerts before invoices are due?', 'Yes. Invoice due alerts notify you on your phone before or on the due date, scheduled locally.'],
    ],
    body: `
Remembering who owes you — and finding the right words — is the hardest part of getting paid. The Get paid list does both.

## What it shows

Every invoice that's due or overdue, with the customer, amount, how late it is, and the right next step.

## Sending a reminder

1. Tap the invoice in **Get paid**.
2. Opero drafts a polite message with the invoice number, amount, due date and payment link.
3. Choose WhatsApp, email or text, edit if you like, and send.

## Due alerts

Turn on invoice due alerts and Opero notifies you before or on due dates — so reminders go out on time.

## Recording payment

When money arrives, record it. Part-payments keep the balance visible; fully paid invoices drop off the list.

!cta
`,
  },
  {
    slug: 'opero-backup-and-restore',
    cat: 'opero',
    date: D,
    title: 'Backing up Opero and moving to a new phone',
    seoTitle: 'Back Up and Restore Opero (new phone guide)',
    description: 'Opero stores your records on your phone. How to export a backup, keep it safe, and restore everything on a new device.',
    related: ['local-first-vs-cloud-invoicing', 'what-records-to-keep-as-a-freelancer', 'getting-started-with-opero'],
    faq: [
      ['Does Opero back up to the cloud automatically?', 'Not today. You export a backup file and save it where you choose. Optional cloud backup is planned; the app will say clearly when it’s available.'],
      ['Will my Pro subscription move to a new phone?', 'Pro bought through Google Play is tied to your Google account. Sign in to the same account on the new phone and restore purchases in Opero.'],
    ],
    body: `
Because Opero keeps your records on your phone (no account, works offline), backups are your job. It takes a minute.

## Export a backup

1. **More → Data & backup.**
2. Tap **Export business backup**.
3. Save the file somewhere that isn't your phone — your cloud drive, email to yourself, or a computer.

Do it weekly, and always before changing or resetting your phone.

## Restore on a new phone

1. Install Opero.
2. **More → Data & backup** → **Restore business data**, choose your backup file and confirm.
3. Check your customers and documents are there.

## Exports for your accountant

CSV reports of invoices, payments and expenses are separate from backups — they're for reading, not restoring.

!cta
`,
  },
  {
    slug: 'opero-profit-on-every-quote',
    cat: 'opero',
    date: D,
    title: 'See your profit on every quote (privately) with Opero',
    seoTitle: 'Profit on Every Quote: private job costing in Opero',
    description: 'Add what each line costs you and Opero shows profit and margin as you quote — never printed on the PDF or included in the message to the client.',
    related: ['markup-vs-margin', 'how-to-quote-a-job', 'break-even-for-freelancers'],
    faq: [
      ['Can clients see my costs?', 'No. Line costs are private: they never appear on the PDF, in the message you send, in CSV exports for clients or in the optional AI.'],
      ['Do I need to enter costs on every line?', 'No — only where it helps. Lines without a cost are simply left out of the profit figure.'],
    ],
    body: `
Most quoting mistakes are invisible until the job's done: the materials cost more than you thought, and the margin disappeared.

## How it works

1. On any line, add **your cost** (materials, subcontractor, hire).
2. Opero shows the **profit and margin** on the quote as you build it.
3. Adjust prices until the job is worth doing.
4. Send — your costs stay private.

## Saved items remember costs

Save common materials with your cost and price; every quote that uses them shows the margin automatically.

## Learn more

- [[markup-vs-margin]]
- [Profit margin calculator](/tools/profit-margin-calculator.html)
- [Job price calculator](/tools/job-price-calculator.html)

!cta
`,
  },
  {
    slug: 'send-quotes-and-invoices-from-opero',
    cat: 'opero',
    date: D,
    title: 'Sending quotes and invoices from Opero: WhatsApp, email, Telegram and text',
    seoTitle: 'Send Invoices on WhatsApp, Email or Telegram with Opero',
    description: 'How Opero’s Send screen attaches your PDF and writes the message for WhatsApp, WhatsApp Business, Telegram, email or text — and never sends without you.',
    related: ['how-to-send-an-invoice-on-whatsapp', 'how-to-email-an-invoice', 'opero-get-paid-list'],
    faq: [
      ['Does Opero send messages for me?', 'No. Opero opens the app you choose with the PDF attached and the message filled in. You press send there.'],
      ['When is a document marked as sent?', 'Only after you confirm in Opero that you sent it, so your Get paid list stays accurate.'],
    ],
    body: `
Your clients are on different apps. Opero meets them there.

## Where you can send

- **WhatsApp** and **WhatsApp Business** — with the PDF attached.
- **Telegram** — with the PDF.
- **Email** — your own email app, PDF attached, subject and message filled in.
- **Text message** — a message with your payment link.
- **Any other app** through the share menu.

## The message

Opero writes a short, editable message with the document number, amount, due date and payment link. Change anything before sending.

## You stay in control

Opero never sends anything by itself. After you send, confirm in Opero, and the document is marked sent — which starts the due-date clock in Get paid.

!cta
`,
  },
];
