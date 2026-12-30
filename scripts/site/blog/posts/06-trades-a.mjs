// Trade guides (part 1): home services. Each guide must be specific to the trade — no templated filler.
const D = '2026-12-24';
const t = (slug, title, seoTitle, description, body, faq, related) => ({ slug, cat: 'trades', date: D, title, seoTitle, description, body, faq, related });

export default [
  t('invoice-template-for-plumbers', 'Plumber invoices and quotes: what to include', 'Plumber Invoice Template: what to include (free guide)',
    'Call-out fees, parts, labour by the hour, emergency rates and warranties — how to quote and invoice plumbing work clearly so customers pay on the day.', `
Plumbing jobs range from a 30-minute tap washer to a full bathroom. Your paperwork needs to handle both — and customers often want to pay before you've packed up.

## Typical lines on a plumbing invoice

| Line | Unit | Notes |
|---|---|---|
| Call-out / attendance | each | Covers travel and the first period on site |
| Labour | hours | Say the rate; separate emergency/out-of-hours rate |
| Parts | each | Name the part (e.g. "15 mm compression valve") |
| Consumables | each | Sealant, PTFE, fittings — or include in labour |
| Waste removal | each | Old cylinder, radiators |

## Quoting larger jobs

For bathrooms, boilers or re-pipes, quote fixed prices for defined work, list exclusions (tiling, making good, electrics), and ask a deposit to cover materials. See [[deposits-explained]].

## Emergency work

State your out-of-hours rate *before* you set off, in a message the customer replies to. Surprise rates are the commonest cause of disputes.

## Get paid before you leave

Send the invoice from your phone at the door, with a payment link and QR code. Many customers pay right there. See [[payment-links-and-qr-codes]].

## Warranty and notes

Note guarantees on parts and workmanship, and any advice you gave ("recommend replacing the stopcock within 12 months").

!cta

## Say it, don't type it

"Invoice Daniel 180 dollars for replacing the kitchen tap." Opero drafts the invoice and finds or adds Daniel as a customer. Add the call-out charge or parts as extra lines in the editor — saved items make that quick.
`, [
    ['Should plumbers charge a call-out fee?', 'Many do, to cover travel and the first period on site. Whatever you choose, state it when the customer books.'],
    ['Do I list parts separately?', 'Listing parts separately is clearer and helps with warranties. Name each part rather than writing “parts”.'],
  ], ['invoice-template-for-electricians', 'best-invoice-app-for-tradespeople', 'deposits-explained']),

  t('invoice-template-for-electricians', 'Electrician invoices and quotes: a practical guide', 'Electrician Invoice Template & Quote Guide',
    'How electricians can quote and invoice clearly: labour, materials, certificates and testing, fixed-price jobs and variations found on site.', `
Electrical work has two things many trades don't: testing and certification, and plenty of surprises behind walls. Your quotes and invoices should handle both.

## Common lines

| Line | Unit |
|---|---|
| Labour | hours or days |
| Materials (cable, accessories, consumer unit) | each / metres |
| Testing and certification | each |
| Making good | each — or state it's excluded |
| Waste disposal | each |

## Quoting with unknowns

For rewires and fault-finding, quote what you can see and **estimate** what you can't, with a clear rule: "If additional faults are found, we'll stop and agree a price before continuing." See [[handling-changes-to-a-quoted-job]].

## Certificates

If you issue certificates or test results, name them on the invoice so the customer knows what they've received. Some customers only pay once they've seen the paperwork.

## Deposits

For consumer units or large rewires, a deposit covering materials protects you from cancellations after you've bought parts.

!cta

## Example capture

"Quote Priya 1,200 dollars for a new consumer unit and remind me Friday at 10 to follow up." Opero drafts the quote and the follow-up reminder. Split it into parts, labour and testing in the editor, and add a deposit before you send.
`, [
    ['Should testing be a separate line?', 'Showing testing and certification separately explains part of your price and reminds the customer they’re receiving paperwork.'],
    ['How do I handle extra faults found mid-job?', 'Stop, explain, price the extra work and get a written yes before continuing. Add it as its own line on the invoice.'],
  ], ['invoice-template-for-plumbers', 'invoice-template-for-contractors', 'handling-changes-to-a-quoted-job']),

  t('invoice-template-for-contractors', 'Invoices and quotes for building contractors', 'Contractor Invoice Template: quotes, deposits, stages',
    'Building and renovation work needs clear scopes, staged payments and variations. How contractors can quote, invoice and protect their cash flow.', `
Renovations run for weeks, involve suppliers and subcontractors, and almost always change along the way. Good paperwork keeps everyone aligned — and keeps you solvent.

## Quote structure

1. **Scope** — room by room or stage by stage.
2. **Materials** — supplied by you or the client?
3. **Labour** — by stage or by day.
4. **Exclusions** — skips, permits, decoration, making good.
5. **Payment schedule** — deposit and stages.
6. **Validity** — material prices move. See [[quote-validity-and-expiry]].

## Staged payments

| Stage | Payment |
|---|---|
| Acceptance | Deposit (materials, booking) |
| First fix complete | Stage payment |
| Second fix complete | Stage payment |
| Completion | Balance |

See [[milestone-payments]].

## Variations

Every change gets a price and a written yes before the work. List variations as separate lines on the next invoice. See [[handling-changes-to-a-quoted-job]].

## Know your margin

Enter what materials and subcontractors cost you; check profit before sending. Our [job price calculator](/tools/job-price-calculator.html) helps.

!cta
`, [
    ['How often should contractors invoice on long jobs?', 'At agreed stages or at regular intervals (for example every two weeks), so you’re never far out of pocket.'],
    ['Should subcontractor costs appear on my invoice?', 'Usually you bill the client for the work at your price; your costs stay private. Opero keeps line costs private and never prints them.'],
  ], ['opero-vs-joist', 'milestone-payments', 'how-to-quote-a-job']),

  t('invoice-template-for-handymen', 'Handyman invoices: pricing small jobs without losing money', 'Handyman Invoice Template & Pricing Guide',
    'Lots of small jobs, mixed tasks and quick visits: how handymen can price, quote and invoice efficiently — minimum charges, task lists and materials.', `
Handyman work is many small jobs in one visit: a shelf, a sticking door, a leaking tap. The risk is spending more time on paperwork than the work is worth.

## Pricing models

| Model | When it fits |
|---|---|
| Hourly (with a minimum) | Mixed task lists |
| Half-day / day rate | Long lists, one customer |
| Fixed price per task | Common, repeatable jobs |

A **minimum charge** (for example the first hour) makes short visits worth the travel.

## Invoice structure

List each task on its own line — "Hang 3 shelves (customer's brackets)", "Adjust and plane bathroom door" — plus materials. Customers love seeing what they got.

## Save your common jobs

Flat-pack assembly, TV mounting, curtain poles: save them with your standard price and pick them in seconds.

## Get paid on the spot

Most handyman customers are happy to pay before you leave if paying is easy — send the invoice with a payment link at the door.

!cta

## Example

"Invoice Helen 3 hours at 55 dollars for shelves and door repairs." Opero drafts the invoice with the hours and rate; add materials as a second line.
`, [
    ['Should I charge a minimum?', 'Many handymen do, to cover travel and setup on short visits. State it when booking.'],
    ['How do I price a long list of small jobs?', 'A half-day or day rate is often simpler than pricing each task, and customers like the certainty.'],
  ], ['invoice-template-for-painters', 'best-invoice-app-for-tradespeople', 'how-to-price-your-services']),

  t('invoice-template-for-painters', 'Painter and decorator quotes and invoices', 'Painter & Decorator Quote and Invoice Guide',
    'Pricing by room, area or day; preparation, coats and materials; who supplies the paint — how decorators can quote clearly and invoice without disputes.', `
Painting quotes go wrong in one place: preparation. Customers see "paint the hallway"; you see filling, sanding, caulking and two coats.

## Spell out the scope

- Rooms or areas, and surfaces (walls, ceilings, woodwork).
- Preparation included (filling, sanding, caulking, masking).
- Number of coats.
- Who supplies paint, and which brand/finish.
- Furniture moving and protection.

## Pricing options

| Method | Notes |
|---|---|
| Per room | Easy for customers to compare |
| Per square metre | Accurate for large areas |
| Day rate | Good for complex prep or heritage work |

## Materials

If you supply paint, list it with quantities. If the customer does, say so — and what happens if they buy the wrong amount.

## Deposits and timing

For larger jobs, a deposit secures your dates and covers paint. Say what happens if the customer delays the start.

!cta
`, [
    ['Should I include paint in my quote?', 'Either works. If you include it, name the product and finish; if the customer supplies it, list what they need to buy.'],
    ['How do I avoid disputes about finish quality?', 'Describe preparation and coats in the quote, and walk through the finished work with the customer before invoicing.'],
  ], ['invoice-template-for-handymen', 'how-to-quote-a-job', 'deposits-explained']),

  t('invoice-template-for-cleaners', 'Cleaning business invoices: one-offs, regulars and contracts', 'Cleaning Invoice Template: regular & one-off cleans',
    'Regular domestic cleans, end-of-tenancy and commercial contracts: how cleaners can price, invoice weekly or monthly, and handle cancellations.', `
Cleaning businesses invoice often, for similar amounts, to the same customers. That makes recurring invoices and clear cancellation terms essential.

## Common pricing

| Service | Typical pricing |
|---|---|
| Regular domestic clean | Per visit or per hour |
| Deep / end-of-tenancy clean | Fixed price per property size |
| Commercial | Monthly contract |
| Extras (oven, windows, fridge) | Fixed add-ons |

## Invoice weekly or monthly?

For regulars, many cleaners invoice **monthly in arrears** listing each visit date, or **weekly** for newer customers. Recurring drafts save rebuilding the same invoice — see [[recurring-invoices-explained]].

## Cancellations and access

Write it down: how much notice, what's charged for late cancellations, and what happens if you can't get in.

## Supplies

Say whether you bring products and equipment, or use the customer's.

!cta

## Example

"Invoice Grace 4 sessions at 75 dollars for weekly cleaning." Opero drafts it with the quantity and rate; add an oven clean as an extra line if you did one.
`, [
    ['Should I invoice regular cleaning customers per visit?', 'Many cleaners invoice monthly listing each visit, which is less admin for both sides. New customers may suit per-visit invoicing at first.'],
    ['Can I charge for late cancellations?', 'If it’s in your agreed terms. State the notice period and the charge when the customer starts.'],
  ], ['recurring-invoices-explained', 'payment-terms-explained', 'invoice-template-for-landscapers']),

  t('invoice-template-for-landscapers', 'Gardener and landscaper quotes and invoices', 'Landscaping & Gardening Invoice and Quote Guide',
    'Seasonal maintenance, one-off clearances and landscaping projects: how gardeners and landscapers can quote, invoice and handle materials and waste.', `
Garden work mixes regular maintenance (predictable, recurring) with projects (quoted, materials-heavy). Treat them differently.

## Maintenance

- Price per visit or per hour, by season.
- Invoice monthly listing visit dates — use recurring drafts.
- State what happens in bad weather.

## Projects (patios, fencing, planting)

| Line | Notes |
|---|---|
| Design / site visit | Optional, sometimes refundable on acceptance |
| Materials | Slabs, sleepers, plants, gravel — with quantities |
| Plant/machine hire | Diggers, skips |
| Labour | Days |
| Waste removal | Green waste, spoil |

Take a deposit for materials and hire; agree what happens if weather delays the start.

## Plants and guarantees

Be clear on plant guarantees — many depend on the customer watering. Write it on the quote.

!cta
`, [
    ['How should I price seasonal garden maintenance?', 'Per visit or per hour, with a clear list of what each visit includes. Review prices each season.'],
    ['Should waste removal be charged separately?', 'It’s a real cost (time, transport, disposal fees), so many landscapers list it as its own line.'],
  ], ['invoice-template-for-cleaners', 'deposits-explained', 'recurring-invoices-explained']),

  t('invoice-template-for-carpenters', 'Carpenter and joiner quotes: bespoke work priced properly', 'Carpenter Invoice & Quote Guide (bespoke work)',
    'Bespoke furniture, fitted wardrobes, doors and joinery: how carpenters can quote design time, timber and fitting, and protect themselves with deposits.', `
Bespoke joinery has a long gap between "yes" and "finished", and you buy expensive timber up front. Your quote needs to reflect that.

## What to cost

- **Design and measuring** — often under-charged.
- **Materials** — timber, sheet goods, hardware, finishes, with waste allowance.
- **Workshop time** — making.
- **Site time** — fitting and finishing.
- **Delivery.**

## Payment structure

| Stage | Share |
|---|---|
| Design approved | Deposit to cover materials |
| Ready to fit | Stage payment |
| Fitted | Balance |

## Drawings and changes

Attach or reference approved drawings. Any change after approval is a variation with its own price.

!cta

## Know your margin

Bespoke work is where margins quietly disappear. Add your material costs to each line and check profit before sending.
`, [
    ['Should I charge for design time?', 'Design and measuring take real time. Many joiners charge for it or include it explicitly in the quote.'],
    ['How much deposit for bespoke furniture?', 'Enough to cover materials is a common rule, since you can’t resell bespoke work easily.'],
  ], ['invoice-template-for-contractors', 'markup-vs-margin', 'milestone-payments']),

  t('invoice-template-for-roofers', 'Roofing quotes and invoices: scope, access and weather', 'Roofing Invoice and Quote Guide',
    'Repairs, re-roofs and gutters: how roofers can quote clearly for access equipment, materials and unknowns, and handle weather delays and deposits.', `
Roofing quotes carry three special risks: access costs, hidden damage, and weather. Put all three in writing.

## Lines to include

| Line | Notes |
|---|---|
| Access (scaffold, tower, platform) | Hire and erection |
| Strip and disposal | Old coverings, skip |
| Materials | Tiles/slates, membrane, battens, flashing |
| Labour | Days |
| Gutters / fascias | If included |

## Unknowns

"Rotten timbers found once stripped will be priced and agreed before replacement." Then do exactly that.

## Weather

Say that dates may move with weather, and that the price holds for the quoted validity period.

## Deposits

Scaffold and materials are big upfront costs — a deposit is normal for re-roofs.

!cta
`, [
    ['Should scaffold be a separate line?', 'Showing access costs separately explains part of the price and makes it clear why small repairs can still be costly.'],
    ['How do I quote for damage I can’t see?', 'Quote the visible work and state how any hidden damage will be priced and agreed before you carry it out.'],
  ], ['invoice-template-for-contractors', 'handling-changes-to-a-quoted-job', 'quote-validity-and-expiry']),

  t('invoice-template-for-hvac', 'Heating and air-conditioning invoices: service, repair and install', 'HVAC Invoice Template: service, repair & install',
    'Service visits, breakdowns and new installs: how heating and HVAC engineers can structure quotes and invoices, service plans and parts.', `
Heating and HVAC work splits into three kinds of job, each with different paperwork.

## 1. Service visits

Fixed price per unit serviced, often recurring yearly. Remind customers when the next one's due.

## 2. Breakdowns and repairs

| Line | Notes |
|---|---|
| Call-out / diagnosis | Fixed fee |
| Labour | Hours |
| Parts | Named, with part numbers if useful |

Quote the repair after diagnosis, before fitting expensive parts.

## 3. New installations

Fixed-price quote with equipment model, accessories, labour, commissioning and removal of old units. Take a deposit to cover equipment.

## Warranties and registrations

Note manufacturer warranties and anything the customer must do to keep them (such as annual servicing).

!cta
`, [
    ['Should I quote before ordering expensive parts?', 'Yes — diagnose, then quote the repair and get approval before ordering anything costly.'],
    ['Can I set up yearly service reminders?', 'In Opero, add a task with a date for the next service so it appears on your Today screen when it’s due.'],
  ], ['invoice-template-for-plumbers', 'invoice-template-for-electricians', 'deposits-explained']),

  t('invoice-template-for-movers', 'Removals and moving quotes: pricing by volume, time and distance', 'Moving Company Quote and Invoice Guide',
    'House moves, man-and-van and storage: how movers can quote by time, volume or fixed price, and handle extras, waiting time and deposits.', `
Moving quotes fail when the customer's "a few boxes" turns out to be a three-bedroom house. Ask the right questions and put assumptions in writing.

## Pricing models

| Model | Best for |
|---|---|
| Hourly (crew + vehicle) | Short, local moves |
| Fixed price | Surveyed moves |
| Per item | Single items, furniture |

## Assumptions to state

- Inventory or volume estimate.
- Floors, lifts and parking at both ends.
- Packing — who does it.
- Waiting time charges.

## Extras

Packing materials, dismantling/reassembly, storage, long carries.

## Deposits

A booking deposit protects your date, especially at month end and busy seasons.

!cta
`, [
    ['How do I avoid underquoting a move?', 'Ask for an inventory or do a quick video survey, and write the assumptions (rooms, floors, access) on the quote.'],
    ['Should I charge for waiting time?', 'Many movers do, after a grace period. Put the rate in your terms.'],
  ], ['deposits-explained', 'how-to-quote-a-job', 'handling-changes-to-a-quoted-job']),

  t('invoice-template-for-tilers', 'Tiling quotes and invoices: per square metre or per day?', 'Tiler Quote and Invoice Guide',
    'How tilers can price by area or by day, handle preparation, cuts and materials, and avoid disputes about grout, levelling and patterns.', `
Tiling prices hinge on details customers don't think about: substrate prep, cuts, patterns and who buys the tiles.

## Pricing

| Method | Notes |
|---|---|
| Per m² | Common for floors and walls; adjust for pattern and tile size |
| Per day | Better for small, fiddly areas |
| Fixed per room | Bathrooms, kitchens splashbacks |

## Include in the scope

- Removing old tiles.
- Substrate preparation (levelling, boarding, tanking).
- Pattern (straight, brick, herringbone) — herringbone takes longer.
- Trims, grout colour, sealing.
- Who supplies tiles and adhesive.

## Materials

If the customer supplies tiles, ask for 10% extra and say you're not responsible for shortages or batch differences.

!cta
`, [
    ['Should I charge more for large-format or herringbone tiles?', 'They take longer and waste more, so many tilers price them higher. Say why on the quote.'],
    ['Who should buy the tiles?', 'Either works. If the customer buys them, give exact quantities plus spare and note batch numbers should match.'],
  ], ['invoice-template-for-contractors', 'how-to-quote-a-job', 'invoice-template-for-plumbers']),

  t('invoice-template-for-mechanics', 'Mobile mechanic invoices: parts, labour and diagnostics', 'Mobile Mechanic Invoice Template & Guide',
    'Diagnostics, parts with numbers, labour times and call-out fees: how mobile mechanics can quote, get approval and invoice at the roadside.', `
Mobile mechanics work wherever the car is — often with no signal and a customer watching. Speed and clarity matter.

## Typical lines

| Line | Notes |
|---|---|
| Call-out | Distance-based or fixed |
| Diagnostics | Fixed fee, sometimes deducted if repaired |
| Labour | Hours (state your rate) |
| Parts | Name and part number |
| Fluids and consumables | Oil, coolant, filters |
| Disposal | Old oil, batteries |

## Approval before parts

Diagnose, then send a quick quote and wait for "yes" before ordering parts.

## Paperwork the customer keeps

Mileage, vehicle registration and work done help with service history and resale. Put them in the invoice notes.

!cta

## Offline helps

Car parks, lay-bys and garages have bad signal. Opero creates the invoice offline; send it when you're back in range.
`, [
    ['Should diagnostics be charged separately?', 'Many mechanics charge a diagnostic fee and some deduct it if the customer goes ahead with the repair. Say which you do.'],
    ['What vehicle details should go on the invoice?', 'Registration and mileage are useful for the customer’s service history.'],
  ], ['invoice-template-for-handymen', 'how-to-invoice-from-your-phone', 'local-first-vs-cloud-invoicing']),

  t('invoice-template-for-pet-sitters', 'Dog walker and pet sitter invoices', 'Dog Walker & Pet Sitter Invoice Guide',
    'Per walk, per visit or per night: how dog walkers and pet sitters can invoice weekly or monthly, handle holidays, extras and cancellations.', `
Pet care is regular, relationship-based work — invoicing should be simple and predictable.

## Pricing

| Service | Typical unit |
|---|---|
| Group walk | Per walk |
| Solo walk | Per walk (higher) |
| Drop-in visit | Per visit |
| House / overnight sitting | Per night |
| Extras | Additional pet, medication, bath, key holding |

## Invoice rhythm

Weekly or monthly in arrears, listing dates. Recurring drafts make it a two-minute job — see [[recurring-invoices-explained]].

## Holidays and peak dates

Many sitters charge more over holidays and need deposits to hold busy dates.

## Cancellations

State notice periods and charges for late cancellations.

!cta
`, [
    ['Should I invoice pet care weekly or monthly?', 'Weekly suits new clients and short arrangements; monthly suits long-standing regulars.'],
    ['Do I need deposits for holiday bookings?', 'Many sitters take one to hold peak dates. Put the refund rules in writing.'],
  ], ['invoice-template-for-cleaners', 'recurring-invoices-explained', 'deposits-explained']),
];
