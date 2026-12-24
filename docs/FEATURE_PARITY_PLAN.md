# Feature parity plan: InvoiceBase and Invoice Manager references

Status: **in progress** (founder, 23 Dec 2026: "Follow these videos… need all features in premium style"). Decision D-047.
Source: two screen recordings the founder made on their phone (InvoiceBase, 7 min; Invoice Manager, 1.5 min), reviewed
frame by frame (133 distinct screens). This plan lists every feature seen, what Opero has, and when it lands.

**Ships** column: **OTA** = JavaScript only, reaches users through an over-the-air update without a new build;
**v8** = needs a new native module, so it waits for the v8 build (`docs/ACCOUNTS_SYNC_PLAN.md`, `docs/LARGE_SCREENS_PLAN.md`).

## First-run flow (follows InvoiceBase, 0:00–1:10 of the recording)
| Step | InvoiceBase | Opero |
|---|---|---|
| 1 | Blue splash, logo (0–5 s) | Blue intro: logo springs in, lifts into the wave header (done) |
| 2 | "Welcome" feature list, Get Started (6–10 s) | Three swipeable wave pages: Say it once / Look like a pro / Get paid (done) |
| 3 | — (business details are asked inside the first invoice) | Short business setup (name, currency), unchanged |
| 4 | **Upgrade to PRO** right away, closable X (11–41 s): feature carousel (templates, backgrounds, colours, logo, signature, reports, support), plan cards with Best offer, Free vs Pro table, reviews, FAQ, Restore / Help / Feedback menu, Cancel anytime | **Upgrade screen** once, closable: feature carousel from Opero's real Pro features, plans priced by Google Play (yearly marked Best value), Free vs Pro table, FAQ, Restore. **No ratings, reviews or user counts until real ones exist.** Only shown when Pro limits are on |
| 5 | **Select a template for your invoices** (42–66 s): large swipeable previews, PRO badges, Continue (crown when Pro → upgrade), "Default template", last card "More templates" → gallery | Same: carousel of real previews rendered from a sample invoice with the user's business name; Pro template → upgrade; "Use the default"; "See all templates" → gallery with tabs |
| 6 | Gallery tabs Recommend / Simple / Classic / Professional / Colorful / Geometric / Creative (67 s+) | Same tabs |
| 7 | Create invoice with coach marks ("Add your client", "Create your item or service") | First quote/invoice with one-time tips |
| 8 | Leaving the invoice: "Special offer, you have won a gift" pop-up and a 5-star rating dialog | Not copied (fake urgency, steered ratings). Official Play review prompt after the third paid invoice (v8) |

Their Free plan (from the comparison table): basic templates, 3 invoices / 3 estimates / 3 quotes a month, 5 items, 3 shares or downloads, no advanced customisation.

## Status (23 Dec 2026, branch `claude/determined-keller-9gtzvd`, not yet on `main`)
Done (OTA, JS only): welcome flow and press effects; first-run setup → Upgrade (only when limits are on) → template carousel;
24 templates in 6 styles (6 Free) + accent colours; live-preview **Customize** screen (template, colour, font size S/M/L,
PAID stamp, signature, logo, language); signatures (draw, gallery, saved, client signature); PAID stamp; attachments (gallery);
print; saved items (Free 20); saved terms and payment methods; PO number, shipping, unit of measure, discount per line;
due-term chips; business website / tax-number name / licence; client shipping address and tax number; 8 PDF languages
(en, de, es, fr, it, pt, nl, id — Pro) with a default in settings; Documents overview (period sheet, Paid/Unpaid/Overdue,
filters incl. Partially paid and quote Expired, month headers); **Report** (period/client/item/currency filters, total with
paid/unpaid/overdue %, bar/line trend, clients and items by revenue); local invoice due-date notifications (5/3/1 days
before, due day, 1 day overdue); rate us (honest), feedback, invite a friend; Android press-back-again-to-exit.
Deliberately different: Items stays in More and the editor (a 6th bottom slot next to Capture is too cramped).
Built for v8 (24 Dec 2026, branch): Take photo (camera already in builds 7–8), Import from contacts (expo-contacts, read-only), Send as image (drawn inside the WebView, no new module), Play in-app review after the third paid invoice (expo-store-review).
Limits and the Upgrade screen at start: on from v8 (founder, 24 Dec 2026, D-049). Needs founder approval: lifetime product, referral rewards (server), app UI translation.
Still to build (Invoice Manager): receipts, credit notes, custom fields, CSV import, customer ledger, suppliers/POs,
inventory, POS, multiple businesses.

## Feature matrix

### Welcome, paywall and app feel
| Feature in the references | Opero today | Plan | Free / Pro | Ships | Phase |
|---|---|---|---|---|---|
| Animated splash and welcome (earlier login video: blue screen grows into the logo, flowing wave header) | Static welcome with an example card | Animated splash → wave header that morphs between three welcome pages → Start / Explore with sample data | Free | OTA | 1 |
| Premium press effects | Basic opacity press | Spring scale + haptic tick on buttons, rows and cards (Reduce Motion aware) | Free | OTA | 1 |
| Paywall with plan cards, "Best offer", Cancel anytime, FAQ, feature carousel | Plans screen with comparison | Redesigned paywall: feature carousel (templates, signature, colours), plan cards with Best value, FAQ, Restore, Cancel anytime. Prices always from Google Play | — | OTA | 1 |
| Lifetime (one-time) purchase | Monthly / yearly only | One-time `opero_pro_lifetime` product, **needs founder approval and a Play Console product** | Pro | OTA + Play setup | 2 |
| Weekly price breakdown ("Rs 32.69/week") | — | Show yearly as a per-month equivalent (already on the site); no weekly framing | — | OTA | 1 |
| Coach marks on first invoice ("Add your client…") | — | One-time tips on the first quote/invoice | Free | OTA | 1 |
| Rate-us prompt | — | Google Play in-app review after real success (third paid invoice), never gated or rewarded | — | v8 (expo-store-review) | 3 |
| Feedback form, Help Center, Report issue | Help + email support | In-app feedback sheet that opens the user's email with app version | Free | OTA | 2 |

### Documents
| Feature | Opero today | Plan | Free / Pro | Ships | Phase |
|---|---|---|---|---|---|
| **Template gallery** with tabs Recommend / Simple / Classic / Professional / Colorful / Geometric / Creative, PRO badges, live thumbnails | One PDF style | 24 templates in 6 styles, real thumbnails rendered from the user's own document, per-document and default template, accent colour | 6 Free, 18 Pro | OTA | 1 |
| Custom invoice colours | Brand colour from logo | Accent colour picker per template | Pro | OTA | 1 |
| **Signature**: Sign now (draw, landscape pad), Choose from gallery, Take photo; saved signatures list | — | Signature pad (react-native-svg), gallery/photo import (expo-image-picker), saved signatures, default signature on PDFs | Draw: Free · Gallery/photo + several saved: Pro | OTA | 1 |
| **Client signature** on the document | — | Client signs on your phone ("Accepted by") on quotes and invoices; shown on the PDF with date | Pro | OTA | 1 |
| Show "PAID" stamp on invoice | Paid status only | PAID stamp on the PDF when fully paid (toggle) | Free | OTA | 1 |
| Terms or notes, "Please note / T&C", head note & foot note | Default notes/terms in settings (check) | Per-document terms, head note, foot note; defaults in settings | Free | OTA | 1 |
| Notes for self (private) | Customer notes | Private note on a document, never on the PDF | Free | OTA | 1 |
| Attachments / images (gallery, camera) | Expense receipt photos | Images attached to a document, appended to the PDF | Pro | OTA | 1 |
| Custom fields (e.g. PO number, vehicle reg) | — | Up to 5 label/value fields on the PDF | Pro | OTA | 2 |
| Items / Products catalogue | Lines typed each time | Saved items (name, price, unit, tax, private cost) with search when adding a line | Free: 20 items · Pro: unlimited | OTA | 1 |
| Adjustment: discount, tax, shipping | Discount and tax | Add shipping/other charges line | Free | OTA | 2 |
| Currency per document | Workspace currency (+ per document?) | Per-document currency picker | Free | OTA | 2 |
| Payment method on invoice | Payment link + QR | Payment instructions block (bank details text) per document | Free | OTA | 2 |
| Mark as Unpaid / Paid / Partially paid | Payments recorded | Unchanged rule: paid only by recording a payment (D-rule 2); quick "Record full payment" | Free | OTA | 1 |
| Invoice language | English | PDF labels in more languages (Urdu, Arabic, Spanish, French…) | Pro | OTA | 3 |
| Receipts (payment receipt PDF) | — | Receipt PDF per payment | Free | OTA | 2 |
| Estimates → Invoice, Quick invoice | Quote → invoice | Already done; "Quick invoice" shortcut from Today | Free | OTA | 1 |
| Delete invoice | Drafts deletable; issued are void | Unchanged (issued documents are immutable; void instead) | — | — | — |
| Exit form? confirmation with "don't show again" | Unsaved-changes guard (check) | Same, with "don't ask again" | Free | OTA | 1 |
| Print | Share PDF | Print via the system print dialog (expo-print, already installed) | Free | OTA | 1 |

### Lists, clients and reports
| Feature | Opero today | Plan | Free / Pro | Ships | Phase |
|---|---|---|---|---|---|
| Overview cards Paid / Unpaid / Overdue with period (This month / quarter / year / all time) | Today + Get paid | Overview strip on Documents with a period picker | Free | OTA | 1 |
| Status filter chips All / Unpaid / Partially paid / Overdue / Paid | Partial | Filter chips on Documents | Free | OTA | 1 |
| Search | Global search | Also on Documents and Customers lists | Free | OTA | 1 |
| Create client, Show more fields, Import from contacts | Create customer | Import from phone contacts | Free | v8 (expo-contacts) | 3 |
| Financial overview: total sales/purchases, receivables/payables | Reports (Pro) | Dashboard cards | Pro | OTA | 2 |
| Reports: transaction history/ledger, sales/payment, product report, P&L | Reports + CSV | Customer ledger, sales by item, payments report | Pro | OTA | 2 |
| Country localisation prompt (country → currency, tax name) | Region settings | First-run suggestion of currency, date format and tax **label** (e.g. GST); tax **rates** are never guessed (rule 3) | Free | OTA | 1 |
| Export & import | Backup + CSV | Import customers/items from CSV | Pro | OTA | 2 |

### Business modules (Invoice Manager)
| Feature | Opero today | Plan | Free / Pro | Ships | Phase |
|---|---|---|---|---|---|
| Purchase record, purchase order, supplier | Expenses | Suppliers and purchase orders | Pro | OTA | 4 |
| Sales return / credit note | Void | Credit notes linked to an invoice | Pro | OTA | 2 |
| Inventory, low-stock alerts, batch tracking | — | Optional stock on items, alerts | Pro | OTA | 4 |
| POS mode | — | Fast counter-sale screen | Pro | OTA | 4 |
| Multiple businesses ("Add business") | One workspace | Several workspaces | Pro | OTA | 4 |
| Sub-users, cloud account, sync, web/desktop version | — | Needs accounts (D-045) | Pro | v8+ | 3–4 |
| Refer friends for rewards | — | Needs accounts + server validation | — | later | 4 |

## Not copied as shown (store policy and our rules)
- **"4.9 stars" splash and testimonials:** we show no ratings until we have real ones.
- **"You have won a gift / Special offer" pop-up with a countdown:** fake urgency; any discount must be a real Play offer.
- **Rate-us dialog that asks for 5 stars or opens a feedback form first:** Google Play forbids steering ratings; we use the official in-app review prompt only.
- **Ads for other apps ("Family apps (Ad)"):** no ads in Opero.
- **Mark as Paid without a payment:** paid comes only from recorded payments (CLAUDE.md rule 2).

## Free and Pro (proposal, D-047)
Free keeps the full core: quotes, invoices, customers (10 active), 10 issued documents a month, 6 templates, drawn signature,
PAID stamp, terms and notes, receipts, 20 saved items, backup.
Pro adds: all 24 templates and custom colours, signature from photo/gallery and several saved signatures, client signature,
attachments, custom fields, unlimited items, payment links/QR, deposits, recurring, Get paid, expenses, reports, credit notes,
business modules. Limits only apply when `ENFORCE_LIMITS` is turned on (founder decision); records are never locked.

## Phase 1 (now, OTA)
1. Welcome flow and premium press effects
2. Template gallery (24 templates, 6 free) and accent colours
3. Signatures (draw, gallery, photo; saved; client signature) and PAID stamp
4. Items catalogue
5. Document extras: terms, head/foot note, private note, attachments, print
6. Documents overview, period picker and status filters
7. Paywall redesign, coach marks, country suggestion
