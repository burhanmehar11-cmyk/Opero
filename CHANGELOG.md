# Changelog

All notable changes are documented here. Format: [Keep a Changelog](https://keepachangelog.com/); versioning: SemVer.

## [Unreleased] — trade quotations (2027-01-01)
### Added
- **Sizes on a line:** turn on "Work out quantity from sizes", enter pieces × width × height (ft, in, m, cm or mm) and Opero works out the sq ft or m² and prices it — or leave the height empty for a running length.
- **Sections:** give lines a section such as "Aluminium work", "Glass" or "Installation". They print under one heading, with an optional subtotal after each section.
- **Specifications:** tables of what you will supply (brand, gauge, colour, glass thickness…) printed before the prices, with quick starts for aluminium, glass, hardware and materials.
- **Description & amount table:** an optional price table with only the description and the amount, each line showing its working underneath (e.g. "240 sq ft × Rs 900").
- **"Prepared by" and "Client acceptance"** signature lines at the end of a quote.
- **First-run tour:** after setup, a sample quote for your kind of work with your name and logo, then what's free and what Pro adds.
- **7-day free Pro trial** for new subscribers, when Google Play offers it on your account; the Upgrade screen shows the price after the trial and the date to cancel by.
### Changed
- **Whole amounts:** PDFs in rupees (PKR, INR, LKR, NPR, BDT) print "Rs 588,897" instead of "Rs 588,897.00" when no amount has paisa; any currency can choose this in Settings → Documents.
- Terms and payment details: lines starting with "-" print as bullets, and a short "Label:" at the start of a line prints in bold.
### Fixed
- The business logo is saved as soon as you pick it (before, leaving Business profile without tapping Save lost it). You can also add it during setup.

## Website — 2026-12-24

- Blog and comparison hub on operopro.app: 100 articles (19 comparisons, invoicing, quotes, getting paid, 29 trade guides, running a business, using Opero), with categories, related articles, FAQ and an RSS feed.
- SEO: structured data (Organization, WebSite, SoftwareApplication, BlogPosting, Breadcrumb, FAQ), Open Graph/Twitter tags, sitemap with lastmod, new navigation, mobile menu and footer link groups.
- Official Google Play badge on every download button.

## [0.3.0] — build 9 (2026-12-24, internal testing)
### Added
- **Take photo** for attachments, signatures and expense receipts, as well as choosing from your gallery.
- **Import from contacts** when adding a customer: pick one contact and Opero fills in the name, company, email, phone and address it has. Opero only reads the contact you choose and never changes your contacts.
- **Send as image:** on the Send screen choose PDF or Image; the image is one picture of the whole quote or invoice, made on your phone.
- **Foldables and tablets:** a side navigation rail, customers and documents open next to the list, and content stays in a readable column. Phones stay in portrait.
### Changed
- **Free and Pro plans start** in the Google Play app: Free includes 10 active customers and 10 issued quotes or invoices a month, plus the free templates and features; Pro unlocks the rest. Everything you already made stays open, and backup and export are never locked. Existing users see a one-time notice on Today; new users see the Upgrade screen (with a close button) after setup.
- The rating request now uses Google Play's own review card, after your third fully paid invoice (at most twice, 60+ days apart).

## [Unreleased] — 2026-12-23
### Added
- **Templates:** 24 invoice and quote designs in six styles (6 free), accent colours, and a **Customize** screen with a live preview of your document — template, colour, font size, PAID stamp, signature, logo and language.
- **Signatures:** draw or pick from your gallery, save several, and let a client sign on your phone. Optional PAID stamp on fully paid invoices.
- **Saved items** (price, unit, tax, private cost) added to a quote or invoice in one tap; **saved terms and payment methods**.
- New fields: PO number, shipping, unit of measure and a discount on each line, due-date shortcuts, your website, tax-number name and licence, client shipping address and tax number. Photos can be attached to a document and print with it. Print from any issued document.
- **Document languages:** the PDF in English, German, Spanish, French, Italian, Portuguese, Dutch or Indonesian, with a default for new documents.
- **Overview on Documents:** Paid, Unpaid and Overdue for any period, filters for Partially paid and expired quotes, and month headers.
- **Report:** total invoiced with paid / unpaid / overdue shares, a trend chart (bars or line), and your top clients and items — filter by period, client, item and currency.
- **Invoice due reminders:** optional notifications for you 5, 3 or 1 day before an invoice is due, on the day and a day late. Customers are never contacted.
- A short welcome, a first-run template picker, a new Upgrade screen, Rate Opero, Send feedback and Invite a friend. Android: press Back twice to leave the app.

## [Unreleased] — 2026-12-09
### Changed (website)
- **operopro.app landing page:** real Opero screens (light and dark) replace the hand-drawn phones — in the hero and four feature cards; the separate screenshot tour is gone. Headings now use Bricolage Grotesque, the page sits on a soft tinted background with white cards, and the privacy section is a dark band.

## [Unreleased] — 2026-12-08
### Added (build v7)
- **See your profit on every quote:** add “Your cost per unit” to any line (optional, private). The quote or invoice shows your costs, profit and margin — and warns when some lines have no cost yet. It is never printed on the PDF or sent to the customer, and it carries over when you duplicate a quote or turn it into an invoice.
- **Job price calculator** in Business tools: hours × cost of an hour + materials + other costs, your margin and tax → the price to quote.
- **Free calculators on operopro.app/tools/:** profit margin & markup, job price, freelance hourly rate, break-even and VAT/sales tax, with the same maths as the app. Nothing you type leaves your browser.
### Changed (build v7)
- **New look — “Opero Blue”:** a bright white-and-blue design with navy summary cards and an orange accent for Pro, new gradient buttons, a new blue app icon and splash, and a reorganised More tab grouped into Get paid, Money & insights, Work, Your business, App, Plan & data and Support. The website matches.
- Negative percentages now keep their minus sign (e.g. “−0.5%”).
- Send screen logos now look like the real apps: Gmail with Outlook for email, the Telegram and Slack marks on white, and a green Messages icon for text messages.

### Added (build v6)
- **Send invoice / Send quote:** one button on an issued document opens a menu with each app's logo — WhatsApp, WhatsApp Business, Email (Gmail, Outlook…), Telegram, Text message and Slack & more apps. WhatsApp, Telegram and email get the PDF attached plus a ready message with the amount, due date and payment link (WhatsApp opens the customer's chat when their number has a country code). You press Send in your own app; back in Opero, “Did you send it?” marks it as sent. Opero never sends anything itself.
- **Business tools** (More → Business tools): profit margin & markup (or the price for a target margin), hourly rate for a yearly income, break-even jobs per month, and add/remove tax. Exact integer maths, offline, nothing saved.
- Pro feature locks are built (payment links, deposits, recurring, Get paid, new expenses, reports) but **off** until paid plans start; records you already have always stay usable.
### Changed
- **Opero Pro is sold through Google Play only for now.** The website no longer offers web checkout and points to the Android app; the app hides “Have an Opero Pro code?” (people who already redeemed a code still see it).
### Added
- **Subscribe in the app with Google Play** (Android build v4+): Upgrade to Pro shows Google Play's real local price for monthly or yearly, opens Google Play's payment sheet, and turns Pro on when the payment completes. Restore purchases and Manage subscription work from Plans and Billing; the app re-reads your Play subscription every time it opens. Shows “Plans unavailable” until the Opero Pro subscription is live in Play Console.
- **Opero Pro with Paddle:** checkout on operopro.app (kept off publicly until tested), a thanks page that shows your Opero Pro code, and More → Plans → “Have an Opero Pro code?” to unlock Pro on your phone. Opero's server checks the code with Paddle (read-only) and the app re-checks daily; Pro stays on offline until the paid period ends.
- **New website** (operopro.app): full landing page with product walkthrough, features, privacy, pricing with a yearly/monthly toggle, plan comparison, FAQ and a System/Light/Dark theme switcher. Paddle checkout is built in but stays off until a web purchase can unlock Pro in the app.
- **Plans screen** (More → Plans): Free vs Pro side by side with planned prices; says clearly that purchases aren't open yet and everything is free during the beta.
- **Quick theme switch:** a sun/moon button on Today and a System/Light/Dark control at the top of More.
- **Motion:** screens fade in, buttons spring on press, the recording label pulses, Android screens slide in and modals rise from the bottom. All of it turns off with the system Reduce Motion setting.
- **More colour:** tinted icon tiles on rows and quick actions, a gradient hero card, a filled Capture button in the tab bar.
### Changed
- Pricing: Pro is now planned at US$9.99/month or US$79.99/year (was US$14.99/US$119.99); Free now includes 10 issued documents a month (was 5).
- **Get paid:** a chase list of overdue invoices, deposits due, invoices due soon and quotes waiting for an answer, with a ready-to-edit reminder that opens WhatsApp, SMS or email (Opero never sends anything itself). Today shows the top three.
- **Payment link + QR:** add your Stripe, PayPal or other https payment link in Settings → Documents; it is printed on quotes and invoices with a QR code and shared from a full-screen “Payment link & QR” page.
- **Deposits** on quotes and invoices (percentage or fixed amount), carried from quote to invoice and shown as “Deposit due now” until paid.
- **Recurring invoices:** repeat an issued invoice weekly, monthly, quarterly or yearly; Opero prepares a draft on each date for you to check and issue.
- **Expenses** with categories, tax, customer link and receipt photo; **Reports** of invoiced, received, expenses and profit per currency, by customer and by category, with CSV export for your accountant.
- **Opero AI (beta, off by default):** optional Gemini-powered Capture that understands longer, messier instructions and other languages. Every price, name and date is checked against your words before you review it; it falls back to the offline parser when unavailable. Not active until Opero’s AI endpoint is deployed on EAS Hosting (server/ai).
### Changed
- Database migration 3 (payment links, deposits, recurring schedules, expenses). Backups include the new tables.

## [0.2.1] — 2026-12-02 (unreleased)
### Added
- Automatic releases: pushes to `main` publish an over-the-air update to Android users, or build and submit a new Play release when native code changes (EAS Workflows). Work-branch pushes refresh the Expo Go preview.
- docs/PLAY_STORE.md — listing copy, policy-form answers, tester plan, build steps.
### Changed
- Update runtime version now follows the native fingerprint for store builds (`app.config.ts`); Expo Go previews keep the SDK runtime.
- Pro prices and purchase controls are hidden until store purchases are live (“Plan & usage”, beta: everything unlocked).
- Help links to support@operopro.app and operopro.app; Privacy and Terms link to the full online policies.
- Android notification icon; phone-only on iOS for v1; Play build/submit profiles (`.apk` preview, `.aab` production, internal track).

## [0.2.0] — 2026-12-02 (unreleased)
### Changed
- New premium "working ledger" interface (light and dark): warm paper, deep ink, petrol-green actions, Instrument Sans/Serif, ledger rows with right-aligned figures.
- Five-tab bar: Today · Customers · Capture · Documents · More; Capture opens as a modal.
- Welcome shows the quote-and-follow-up outcome; workspace setup resumes after interruption and never creates two workspaces.
- Today leads with the next follow-up, outstanding invoices per currency (tap through to the invoices), overdue and upcoming tasks.
- Capture: Type / Record modes with elapsed time and a live-level waveform; Review actions with one card per proposal, each with its own Edit, and “Your words” kept visible.
- Quote/invoice editor with live summary and inline fixes; issued view with balance-due card, breakdown, payment history and state-driven primary action; in-app white-paper PDF preview.
- Customer page with balance per currency, next commitment, documents and dated history.
### Added
- PDF footers: “Page X of Y” with the document number on every page (pdf-lib, offline).
- docs/BILLING.md: Paddle plan with current App Store / Google Play rules.
- Payment reversals with reasons (audit trail kept); idempotent issue, conversion and payments.
- Monthly usage ledger in the business time zone; contextual paywall and Billing (purchases disabled until the store is connected); Data & backup with dry-run restore preview and last-export tracking.
- Settings: business profile, documents & numbering (paper size), currency & time zone & format, appearance (theme, haptics), reminders (default lead time, default time), capture & voice, privacy, help & diagnostics, terms & licences, about.
- Guide money fixtures (USD 58.29, JPY, KWD, mixed tax) and the fixed-clock first-demo test.
- Three identity concepts rendered for comparison.

## [0.1.0] — 2026-12-01 (unreleased)
### Added
- Opero brand identity: Loop symbol, Fraunces wordmark, lockups, app icon, Android adaptive icons, splash, store graphics — all generated by `npm run brand`.
- Design system with light/dark themes and WCAG AA contrast tests.
- Local-first SQLite data layer with workspace-scoped constraints and migrations.
- Onboarding (no account), labelled sample-data mode, business profile with logo.
- Today dashboard with receivables by currency, attention list, overdue invoices, drafts, activity.
- Capture: typed and voice (dev build) instructions → editable preview → atomic confirmation, undo, history.
- Customers with notes, timeline, archive and safe delete.
- Tasks with local reminders, snooze and complete/reopen.
- Quotes and invoices: drafts, line items, discounts, tax, issue with sequential numbers, void, duplicate, quote → invoice, manual payments, PDF preview/share.
- Email drafts from verified records; keyword search with filters.
- Backup export/restore, erase-all, capture-history privacy toggle.
- Plan model with usage display (limits not enforced; purchases not yet available).
- EAS project and Expo Go preview via EAS Update (`preview` branch).
- CI: lint, typecheck, tests, production audit and iOS/Android bundling.
