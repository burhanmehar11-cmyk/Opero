// Trade guides (part 2): creative and professional services.
const D = '2026-12-24';
const t = (slug, title, seoTitle, description, body, faq, related) => ({ slug, cat: 'trades', date: D, title, seoTitle, description, body, faq, related });

export default [
  t('invoice-template-for-photographers', 'Photography invoices and quotes: sessions, licences and deposits', 'Photographer Invoice Template & Quote Guide',
    'Session fees, editing, prints and usage licences: how photographers can quote and invoice weddings, portraits and commercial shoots clearly.', `
Photography pricing mixes time, deliverables and *rights*. Spell all three out or you'll be asked for "just a few more edits" and free commercial use.

## Typical lines

| Line | Notes |
|---|---|
| Session / shoot | Hours or half/full day |
| Editing | Number of edited images |
| Travel | Mileage or fixed |
| Prints / albums | Products, with quantities |
| Usage licence | Commercial work: where, how long, which media |

## Weddings and events

A booking deposit secures the date (often non-refundable — check your local consumer rules), with the balance due before the event. See [[deposits-explained]].

## Commercial shoots

Name the licence: "Web and social use, 12 months, UK and EU." Extra use is a new licence.

## Delivery and extras

Say how many images, delivery format and timing, and the price of extra edits.

!cta
`, [
    ['Should I take a deposit for weddings?', 'Most wedding photographers do, to secure the date. State the refund and rescheduling terms in writing.'],
    ['How do I invoice image licensing?', 'Add a line describing the usage (media, territory, duration). Any extra usage is priced separately.'],
  ], ['invoice-template-for-videographers', 'deposits-explained', 'invoice-template-for-graphic-designers']),

  t('invoice-template-for-videographers', 'Videographer quotes and invoices: pre-production to final cut', 'Videographer Invoice and Quote Guide',
    'Pre-production, shoot days, editing, revisions, music licences and usage: how videographers can quote projects and invoice in stages.', `
Video projects run in phases and are prone to revision creep. Quote by phase and limit revisions.

## Phases

| Phase | Lines |
|---|---|
| Pre-production | Planning, scripting, location scouting |
| Production | Shoot days, crew, equipment |
| Post-production | Editing days, colour, audio, graphics |
| Licences | Music, stock footage |
| Delivery | Formats, cut-downs for social |

## Revisions

"Two rounds of revisions included; further rounds at [rate] per hour." Define what a round is.

## Payment stages

Deposit on booking, a stage payment after the shoot, balance on delivery of the final cut. See [[milestone-payments]].

!cta
`, [
    ['How many revisions should I include?', 'Two rounds is a common default. Define a round (one consolidated set of feedback) and price extra rounds.'],
    ['Should music licences be billed separately?', 'Listing them separately shows the client a real third-party cost and makes it clear what’s licensed.'],
  ], ['invoice-template-for-photographers', 'milestone-payments', 'handling-changes-to-a-quoted-job']),

  t('invoice-template-for-graphic-designers', 'Graphic design invoices: fixed fees, revisions and file handover', 'Graphic Designer Invoice Template & Guide',
    'Logos, brand identities and design retainers: how designers can quote fixed fees, limit revisions, hand over files and invoice in stages.', `
Design clients often can't picture the result, so the scope needs to be concrete: deliverables, rounds and files.

## Quote by deliverable

| Deliverable | Notes |
|---|---|
| Discovery / brief | Workshop or questionnaire |
| Concepts | Number of initial routes |
| Revisions | Number of rounds |
| Final artwork | Formats (SVG, PDF, PNG) |
| Brand guidelines | Pages |

## Payment

50% to start and 50% on completion is common for smaller projects; stages for larger ones.

## File handover

Many designers release final files (and rights) on full payment. Say so on the quote.

## Retainers

Ongoing work suits a monthly retainer — see [[retainer-agreements-for-freelancers]].

!cta
`, [
    ['Should I release files before I’m paid?', 'Many designers send watermarked or low-resolution proofs and release final files on full payment. State it upfront.'],
    ['How do I price a logo?', 'Base it on the time for discovery, concepts and revisions at your rate, plus the value to the client. Our hourly rate calculator helps with the time part.'],
  ], ['invoice-template-for-web-developers', 'handling-changes-to-a-quoted-job', 'how-to-price-your-services']),

  t('invoice-template-for-web-developers', 'Web developer invoices: projects, hosting and maintenance', 'Web Developer Invoice Template & Guide',
    'Fixed-price builds, hourly changes, hosting and maintenance plans: how web developers can quote, invoice in milestones and bill recurring services.', `
Web projects combine a one-off build with ongoing costs. Keep them separate on paper.

## The build

Quote by milestone: discovery, design, build, launch. Each with deliverables and acceptance criteria. See [[milestone-payments]].

## Change requests

After sign-off, changes are priced separately — hourly or as mini-quotes. See [[handling-changes-to-a-quoted-job]].

## Recurring services

| Service | Billing |
|---|---|
| Hosting | Monthly or yearly |
| Maintenance / updates | Monthly retainer |
| Domain renewals | Yearly, at cost or with a fee |

Recurring invoices keep these on autopilot — see [[recurring-invoices-explained]].

## Third-party costs

Plugins, themes, fonts and services: say who pays and in whose name they're registered.

!cta
`, [
    ['Should hosting be on the same invoice as the build?', 'Keeping recurring services on their own recurring invoice makes renewals clearer for both sides.'],
    ['How do I stop endless small changes?', 'Define what’s included at launch, then price changes separately or offer a maintenance retainer with a set number of hours.'],
  ], ['invoice-template-for-graphic-designers', 'retainer-agreements-for-freelancers', 'recurring-invoices-explained']),

  t('invoice-template-for-consultants', 'Consultant invoices: day rates, retainers and expenses', 'Consultant Invoice Template & Guide',
    'Day rates, fixed-fee engagements, retainers and expenses: how independent consultants can invoice clearly for corporate clients and their AP teams.', `
Consultants usually bill companies — which means purchase orders, accounts-payable teams and strict invoice formats.

## Pricing models

| Model | Notes |
|---|---|
| Day rate | Most common; define a "day" |
| Fixed-fee engagement | Defined deliverables |
| Retainer | Monthly access or hours |

## What corporate clients need

- **PO number** on every invoice.
- **Correct legal entity** and billing address.
- **Timesheet or deliverable** reference.
- Sent to the **AP inbox**, not just your contact.

## Expenses

List rebillable expenses separately with dates, and agree in advance which are rebillable.

!cta
`, [
    ['What is a PO number and why does it matter?', 'A purchase order number is the client’s internal approval reference. Many companies cannot pay an invoice without it.'],
    ['How should I bill travel expenses?', 'As separate lines with dates and descriptions, at cost or as agreed in your contract.'],
  ], ['how-to-email-an-invoice', 'retainer-agreements-for-freelancers', 'payment-terms-explained']),

  t('invoice-template-for-tutors', 'Tutor invoices: lessons, packages and cancellations', 'Tutor Invoice Template & Billing Guide',
    'Per lesson or prepaid packages, online or in person: how tutors and teachers can invoice parents, handle missed lessons and bill termly.', `
Tutoring is regular and personal; parents want simple, predictable billing.

## Pricing options

| Option | Notes |
|---|---|
| Per lesson | Invoice weekly or monthly |
| Prepaid package | e.g. 10 lessons, paid in advance |
| Termly | Fixed fee per school term |

## Missed lessons

State your cancellation window (for example 24 hours) and what happens to late cancellations.

## Invoice details

Student name, lesson dates, subject, duration and rate. Parents often want this for their records.

## Prepaid packages

Track lessons used and remaining; send a new invoice when a package runs low.

!cta
`, [
    ['Should tutors take payment in advance?', 'Prepaid packages or termly fees in advance are common and reduce missed payments.'],
    ['How do I handle missed lessons?', 'Set a cancellation window and stick to it. Put it on your first invoice and in your welcome message.'],
  ], ['invoice-template-for-personal-trainers', 'recurring-invoices-explained', 'payment-terms-explained']),

  t('invoice-template-for-personal-trainers', 'Personal trainer invoices: sessions, blocks and memberships', 'Personal Trainer Invoice Guide',
    'Single sessions, blocks of sessions and monthly plans: how personal trainers and coaches can invoice, take payment upfront and handle no-shows.', `
Coaching works best when payment isn't a weekly conversation. Package it.

## Packages

| Package | Billing |
|---|---|
| Single session | Pay per session |
| Block (e.g. 10 sessions) | Upfront |
| Monthly plan | Recurring |
| Online programme | Monthly or per programme |

## No-shows

Write your cancellation rule into the package terms: late cancellations count as a session.

## Expiry

Blocks should expire after a reasonable time (for example 3 months) so your diary stays predictable.

!cta
`, [
    ['Should I sell sessions in blocks?', 'Blocks paid upfront improve commitment and cash flow. Set an expiry date and a cancellation rule.'],
    ['Can I bill monthly memberships?', 'Yes — set up a recurring invoice for the monthly fee.'],
  ], ['invoice-template-for-tutors', 'recurring-invoices-explained', 'how-to-price-your-services']),

  t('invoice-template-for-makeup-artists', 'Makeup artist and hair stylist invoices for events', 'Makeup Artist Invoice & Booking Guide',
    'Bridal parties, trials, travel and early starts: how makeup artists and stylists can quote events, take booking deposits and invoice the balance.', `
Event beauty work is booked months ahead and delivered in a few hours. Deposits and clear inclusions are essential.

## Common lines

| Line | Notes |
|---|---|
| Bride / main client | Hair and/or makeup |
| Additional people | Per person |
| Trial | Separate session |
| Travel | Mileage or fixed |
| Early start | Before a set time |
| Touch-up / stay-on time | Hourly |

## Booking deposit

A deposit secures the date; the balance is due before or on the day. Write cancellation and rescheduling terms.

## Group bookings

Name who's paying: the bride, or each person individually.

!cta
`, [
    ['Should trials be charged separately?', 'Many artists charge for trials, sometimes deducting part of the fee from the main booking.'],
    ['When should the balance be paid?', 'Commonly a week before the event or on the day — choose one and put it in writing.'],
  ], ['deposits-explained', 'invoice-template-for-photographers', 'invoice-template-for-event-planners']),

  t('invoice-template-for-event-planners', 'Event planner and caterer invoices: deposits, stages and final numbers', 'Event Planner & Caterer Invoice Guide',
    'Deposits, staged payments, final guest numbers and supplier costs: how event planners and caterers can quote and invoice events without surprises.', `
Events have long lead times, many suppliers and numbers that change until the last week.

## Quote structure

- Planning fee (fixed or percentage).
- Per-head costs (catering, drinks).
- Fixed costs (venue, equipment, staff).
- Supplier items.
- Assumptions: guest numbers, timings.

## Staged payments

| When | Payment |
|---|---|
| Booking | Deposit |
| Mid-way | Stage payment |
| Final numbers confirmed | Balance |

## Final numbers

Set a cut-off date for final guest numbers; after that, numbers can go up but not down.

!cta
`, [
    ['How do I handle changing guest numbers?', 'Quote per head, set a cut-off date for final numbers, and invoice the balance on the confirmed figure.'],
    ['Should supplier costs appear on my invoice?', 'Either as part of your package price or as separate lines — be consistent and clear about what’s included.'],
  ], ['milestone-payments', 'deposits-explained', 'invoice-template-for-makeup-artists']),

  t('invoice-template-for-writers', 'Freelance writer invoices: per word, per piece or per project', 'Freelance Writer Invoice Template & Guide',
    'Per word, per article or project fees, kill fees and rights: how copywriters and journalists can quote and invoice publishers and businesses.', `
Writing work is priced several ways — say which you're using, and what the client gets for it.

## Pricing

| Model | Notes |
|---|---|
| Per word | Agree whether it's commissioned or final word count |
| Per piece | Simple for regular formats |
| Per project | Websites, reports |
| Day rate | Copy sprints, workshops |

## Revisions and kill fees

Include a number of revisions. A kill fee covers work done if the client cancels.

## Rights

Say what rights transfer (and when): many writers transfer rights on full payment.

!cta
`, [
    ['What is a kill fee?', 'A fee paid if a client cancels a commissioned piece after work has started — usually a percentage of the agreed fee.'],
    ['Should I charge per word or per piece?', 'Per piece is simpler for regular formats; per word suits variable lengths. Either way, agree it before you start.'],
  ], ['invoice-template-for-translators', 'how-to-price-your-services', 'invoice-template-for-social-media-managers']),

  t('invoice-template-for-translators', 'Translator invoices: per word, minimum fees and rush rates', 'Translator Invoice Template & Guide',
    'Source vs target word counts, minimum charges, rush and specialist rates, certification: how translators can quote and invoice clearly.', `
Translation clients want a price before you start, based on a document you can count.

## Pricing basics

- **Per word** — say whether source or target count.
- **Minimum charge** for short texts.
- **Rush rate** for short deadlines.
- **Specialist rate** for legal, medical or technical work.
- **Certification** as a separate line if applicable.

## Invoice details

Document name, language pair, word count, rate, and delivery date.

## International clients

Many translators bill abroad — see [[how-to-invoice-in-another-currency]].

!cta
`, [
    ['Source or target word count?', 'Source counts let you quote before starting; target counts reflect the final text. Agree which you use.'],
    ['Should I have a minimum fee?', 'Yes, many translators do — short jobs still take admin and context time.'],
  ], ['invoice-template-for-writers', 'how-to-invoice-in-another-currency', 'invoice-in-another-language']),

  t('invoice-template-for-virtual-assistants', 'Virtual assistant invoices: hours, packages and retainers', 'Virtual Assistant Invoice Template & Guide',
    'Hourly billing, monthly packages and retainers: how virtual assistants can invoice clearly, track hours and handle overages.', `
VA work is ongoing and varied — clients need to see what they're paying for without a 40-line invoice.

## Billing options

| Option | Notes |
|---|---|
| Hourly | Invoice monthly with total hours |
| Package | e.g. 20 hours/month, paid in advance |
| Retainer | Availability plus a set of tasks |

## Overages

Agree the rate for hours beyond the package and when you'll tell the client they're close.

## Summaries, not timesheets

A short summary line per task area ("Inbox management — 6 h") is easier to read than every entry.

!cta
`, [
    ['Should VAs bill in advance?', 'Packages and retainers are commonly billed at the start of the month; extra hours are billed at the end.'],
    ['How detailed should my invoice be?', 'Group by task area with hours per group; keep detailed logs available if the client asks.'],
  ], ['retainer-agreements-for-freelancers', 'invoice-template-for-social-media-managers', 'recurring-invoices-explained']),

  t('invoice-template-for-social-media-managers', 'Social media manager invoices: retainers, ad spend and content', 'Social Media Manager Invoice Guide',
    'Monthly retainers, content packages and ad spend: how social media managers can invoice clearly and keep client ad budgets separate.', `
Social media work is usually monthly — and often involves the client's money (ad spend) passing through your hands. Keep it clean.

## Retainer lines

| Line | Notes |
|---|---|
| Management fee | Platforms, posting, community |
| Content package | Number of posts / videos |
| Reporting | Monthly report |
| Ad management | Fee for running ads |

## Ad spend

Best practice: the client pays platforms directly from their own account. If you pay and rebill, list it separately at cost and agree it in writing.

## Contracts

Minimum terms (for example three months) and notice periods are common.

!cta
`, [
    ['Should I pay for client ads myself?', 'Ideally not — having the client pay platforms directly avoids cash-flow and tax complications.'],
    ['How do I bill a monthly retainer?', 'At the start of each month with a recurring invoice; extras at month end.'],
  ], ['invoice-template-for-virtual-assistants', 'retainer-agreements-for-freelancers', 'invoice-template-for-writers']),

  t('invoice-template-for-musicians', 'Musician and DJ invoices for gigs and events', 'Musician & DJ Invoice Template and Guide',
    'Performance fees, travel, equipment, overtime and deposits: how musicians and DJs can quote events and invoice venues and private clients.', `
Gigs are booked in advance and paid in a hurry. Get the deposit, write the inclusions, and invoice the balance before the night.

## Lines

| Line | Notes |
|---|---|
| Performance | Hours or sets |
| Equipment / PA | If supplied |
| Travel | Mileage or fixed |
| Setup / soundcheck | If outside performance time |
| Overtime | Per 30 minutes |

## Deposits and balance

Deposit on booking; balance a week before or on the day. Venues may need a PO number or their own paperwork.

## Requests and extras

First dance learning, special requests or extra sets: price them on the quote.

!cta
`, [
    ['Should DJs take deposits?', 'Most do, to secure the date. Put cancellation terms on the quote.'],
    ['How do I charge for overtime?', 'Set a rate per 30 or 60 minutes and agree it before the event.'],
  ], ['invoice-template-for-event-planners', 'deposits-explained', 'invoice-template-for-photographers']),

  t('invoice-template-for-hairdressers', 'Mobile hairdresser and barber invoices', 'Mobile Hairdresser Invoice Guide',
    'Home visits, travel charges, products and packages: how mobile hairdressers and barbers can price, take payment on the spot and keep records.', `
Mobile hair work is quick, repeat and usually paid on the day. Your invoicing should take seconds.

## Pricing

- **Service menu:** cut, colour, blow-dry, beard trim — saved with your prices.
- **Travel:** a flat fee or by distance.
- **Products** sold separately.
- **Packages:** for regular clients, or care homes with several residents.

## Paid on the day

Send the invoice from your phone with a payment link, or record cash. Either way, keep a record — see [[what-records-to-keep-as-a-freelancer]].

## Care homes and group visits

One invoice per home, listing each resident and service, monthly.

!cta
`, [
    ['Do I need to invoice clients who pay cash?', 'It’s good practice to keep a record of every payment. A quick invoice marked paid gives you both a record.'],
    ['How should I charge for travel?', 'A flat call-out fee or distance bands are both common. Put it on your service menu.'],
  ], ['invoice-template-for-makeup-artists', 'how-to-invoice-from-your-phone', 'what-records-to-keep-as-a-freelancer']),
];
