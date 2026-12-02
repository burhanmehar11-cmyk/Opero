#!/usr/bin/env node
/**
 * Builds the static website for operopro.app into site/ (deployed by
 * .github/workflows/pages.yml). Plain HTML + CSS, no tracking, no cookies.
 *
 *   node scripts/site/build-site.mjs
 *
 * Business details live in SITE below — keep them accurate; Paddle reviews these pages.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = (f, html) => writeFileSync(join(root, 'site', f), html);

const SITE = {
  domain: 'operopro.app',
  name: 'Opero',
  tagline: 'Your business, handled.',
  supportEmail: 'support@operopro.app',
  // Legal operator name shown in Terms/Privacy. Set to the registered business or sole trader name.
  operator: process.env.OPERO_LEGAL_NAME || 'the operator of Opero',
  updated: '2 December 2026',
  monthly: 'US$14.99',
  annual: 'US$119.99',
};

const page = ({ file, title, description, body, current }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="https://${SITE.domain}/${file === 'index.html' ? '' : file}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="https://${SITE.domain}/assets/img/og.png">
<meta property="og:type" content="website">
<meta name="theme-color" content="#F6F5EF">
<link rel="icon" href="/assets/img/favicon.png">
<link rel="apple-touch-icon" href="/assets/img/app-icon.png">
<link rel="stylesheet" href="/assets/site.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site"><div class="wrap">
  <a class="brand" href="/" aria-label="Opero home"><img src="/assets/img/opero-symbol.svg" alt=""><span class="wordmark">opero</span></a>
  <nav class="top" aria-label="Main">
    ${[['/', 'Product', 'index.html'], ['/pricing.html', 'Pricing', 'pricing.html'], ['/support.html', 'Support', 'support.html']]
      .map(([href, label, f]) => `<a href="${href}"${current === f ? ' aria-current="page"' : ''}>${label}</a>`)
      .join('')}
  </nav>
</div></header>
<main id="main">
${body}
</main>
<footer class="site"><div class="wrap">
  <div><span class="wordmark" style="font-size:22px">opero</span><p class="small">${SITE.tagline}<br>© 2026 ${SITE.name}. All rights reserved.</p></div>
  <nav aria-label="Legal and support">
    <a href="/pricing.html">Pricing</a><a href="/terms.html">Terms of Service</a><a href="/privacy.html">Privacy Policy</a><a href="/refunds.html">Refund Policy</a><a href="/support.html">Contact &amp; Support</a>
  </nav>
</div></footer>
</body>
</html>
`;

// ---------------------------------------------------------------------------
const home = `
<div class="wrap hero">
  <div>
    <p class="overline">For freelancers and solo service businesses</p>
    <h1 class="statement">Finish the quote and remember the follow-up before your next call.</h1>
    <p class="lead">Say or type what you agreed with a client. Opero prepares the quote, the invoice and the reminder — you check them, then confirm. Nothing is saved or sent without you.</p>
    <div class="actions">
      <a class="button primary" href="/pricing.html">See pricing</a>
      <span class="badge">iPhone &amp; Android · coming soon</span>
    </div>
  </div>
  <div aria-label="Example: a capture turned into a quote and a follow-up">
    <div class="herocard"><p class="overline">Next follow-up</p><div class="big">Follow up on quote for Sarah Malik</div><div class="muted">Fri, 4 Dec · 10:00 AM</div></div>
    <div class="ledger">
      <p class="overline">Your words</p>
      <p class="quote">“Quote Sarah Malik USD 750 for brand identity design and remind me Friday at 10 AM to follow up.”</p>
      <div class="row"><div><strong>Quote draft</strong><span class="muted">Brand identity design</span></div><span class="figure">USD 750.00</span></div>
      <div class="row"><div><strong>Follow-up task</strong><span class="muted">Fri, 4 Dec 2026 · 10:00 AM</span></div><span class="figure">Reminder</span></div>
    </div>
    <p class="small">Illustrative example.</p>
  </div>
</div>

<section class="band"><div class="wrap">
  <p class="overline">How it works</p>
  <h2>Capture. Review. Done.</h2>
  <div class="grid3" style="margin-top:24px">
    <div class="feature"><span class="icon" aria-hidden="true">1</span><h3>Capture in seconds</h3><p>Type or speak a sentence after a client call. Opero proposes the customer, quote or invoice, task and reminder it heard.</p></div>
    <div class="feature"><span class="icon" aria-hidden="true">2</span><h3>Review every action</h3><p>Each proposal has its own Edit. Dates show in your time zone; amounts show their currency. Cancel creates nothing.</p></div>
    <div class="feature"><span class="icon" aria-hidden="true">3</span><h3>Follow through</h3><p>Issue a numbered PDF, share it yourself, record payments as they arrive and get reminded at the right moment.</p></div>
  </div>
</div></section>

<section class="band"><div class="wrap grid2">
  <div><h2>Money you can trust</h2><p class="muted">Quotes and invoices with exact totals, discounts and tax, calculated to the cent. Issued documents are locked and numbered in order. Balances update the moment you record a payment — and different currencies are never added together.</p></div>
  <div><h2>Yours, on your device</h2><p class="muted">No account needed. Opero works offline and keeps your records on your phone. Export a full backup whenever you like. Opero never sends emails, collects payments or contacts your clients for you.</p></div>
</div></section>

<section class="band"><div class="wrap">
  <h2>Questions</h2>
  <details><summary>Does Opero send invoices or emails for me?</summary><p>No. Opero prepares the PDF and an editable email draft; you send them from your own apps. You decide what is sent and when.</p></details>
  <details><summary>Does it need the internet or an AI subscription?</summary><p>No. Capture runs on your device with Opero's built-in parser, and every core workflow works offline.</p></details>
  <details><summary>Which currencies and countries are supported?</summary><p>Any ISO currency, including zero- and three-decimal currencies, with dates in your business time zone. Opero does not provide tax or legal advice.</p></details>
  <details><summary>When can I download it?</summary><p>Opero is in beta and coming soon to the App Store and Google Play.</p></details>
</div></section>
`;

const pricing = `
<div class="wrap doc" style="max-width:1040px">
  <p class="overline">Pricing</p>
  <h1>Simple plans</h1>
  <p class="lead">Start free. Upgrade when you issue more than a handful of documents a month. Your records and exports are never locked, on any plan.</p>
  <div class="plans">
    <div class="plan">
      <h2>Free</h2>
      <div class="price">US$0</div>
      <ul>
        <li>Up to 10 active customers</li>
        <li>5 newly issued quotes or invoices per month</li>
        <li>Unlimited drafts, tasks, reminders and notes</li>
        <li>Voice and typed capture, PDF sharing, payments tracking</li>
        <li>Full backup and export</li>
      </ul>
    </div>
    <div class="plan pro">
      <h2>Opero Pro</h2>
      <div class="price">${SITE.monthly} <span>/ month</span></div>
      <div class="muted">or <strong>${SITE.annual} / year</strong> (save about 33%)</div>
      <ul>
        <li>Unlimited active customers</li>
        <li>Unlimited issued quotes and invoices</li>
        <li>Everything in Free</li>
      </ul>
      <p class="small">Subscriptions renew automatically until cancelled. Cancel anytime; you keep Pro until the end of the period you paid for. Prices in US dollars; local taxes may apply at checkout.</p>
    </div>
  </div>
  <p class="note" style="margin-top:28px">Opero is in beta. During the beta, all features are available without a subscription.</p>
  <h2>Who processes payments</h2>
  <p>Web purchases of Opero Pro are processed by our online reseller <strong>Paddle.com</strong>, who is the Merchant of Record for those orders and handles billing, tax and refunds. Purchases made inside the App Store or Google Play are processed by Apple or Google under their terms.</p>
  <p class="small">See our <a href="/terms.html">Terms of Service</a> and <a href="/refunds.html">Refund Policy</a>.</p>
</div>
`;

const terms = `
<div class="wrap doc">
  <p class="overline">Legal</p>
  <h1>Terms of Service</h1>
  <p class="muted">Last updated ${SITE.updated}</p>
  <p>These terms govern your use of the Opero mobile app and website at ${SITE.domain} (together, the “Service”), provided by ${SITE.operator} (“we”, “us”). By using the Service you agree to these terms.</p>
  <h2>1. The Service</h2>
  <p>Opero helps you organise customers, tasks, reminders, quotes and invoices on your device. Opero does not send messages to your clients, collect payments from them, file taxes, or provide legal, tax or accounting advice. You are responsible for reviewing every document before you share it and for complying with the laws and tax rules that apply to your business.</p>
  <h2>2. Your data</h2>
  <p>Your business records are stored on your device. You are responsible for keeping backups; data lost with a device cannot be recovered by us. Our <a href="/privacy.html">Privacy Policy</a> explains how information is handled.</p>
  <h2>3. Plans and subscriptions</h2>
  <p>Opero offers a Free plan and a paid subscription, Opero Pro, currently ${SITE.monthly} per month or ${SITE.annual} per year (prices shown at checkout prevail). Subscriptions renew automatically at the end of each period until cancelled. You can cancel at any time; cancellation takes effect at the end of the current billing period and you keep access until then.</p>
  <p><strong>Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all our web orders. Paddle provides all customer service inquiries and handles returns for those orders.</strong> Subscriptions bought through the Apple App Store or Google Play are sold, billed and refunded by Apple or Google under their terms, and are managed in your store account.</p>
  <h2>4. Refunds</h2>
  <p>Refunds are described in our <a href="/refunds.html">Refund Policy</a>.</p>
  <h2>5. Acceptable use</h2>
  <p>Do not use the Service for unlawful purposes, to infringe others' rights, or to attempt to disrupt or reverse-engineer it except where the law allows.</p>
  <h2>6. Intellectual property</h2>
  <p>The Service, including its software, name and logo, belongs to us or our licensors. Your business content belongs to you.</p>
  <h2>7. Availability and changes</h2>
  <p>We may update the Service and these terms. Material changes will be announced in the app or on this page before they take effect. The Service is provided “as is” during the beta.</p>
  <h2>8. Liability</h2>
  <p>To the extent permitted by law, we are not liable for indirect or consequential losses, or for losses arising from documents you issue, amounts you enter or data you do not back up. Nothing in these terms limits liability that cannot be limited by law or your statutory rights as a consumer.</p>
  <h2>9. Contact</h2>
  <p>Questions about these terms: <a href="mailto:${SITE.supportEmail}">${SITE.supportEmail}</a>.</p>
</div>
`;

const privacy = `
<div class="wrap doc">
  <p class="overline">Legal</p>
  <h1>Privacy Policy</h1>
  <p class="muted">Last updated ${SITE.updated}</p>
  <p class="note">Short version: your business records stay on your device. We don't run servers that receive them, and we don't use analytics, advertising trackers or cookies on this website.</p>
  <h2>What the app stores</h2>
  <p>Your business profile, customers, notes, tasks, quotes, invoices, payments and settings are stored in the app's database on your device. We cannot access them.</p>
  <h2>Voice</h2>
  <p>If you choose to record, your device's speech recognition converts speech to text — on the device where supported, otherwise by Apple or Google under their privacy terms. Opero does not store recordings. You can turn off keeping capture text in the app.</p>
  <h2>Notifications, photos and files</h2>
  <p>Reminders are scheduled locally. Photo access is used only if you choose a logo. PDFs, backups and email drafts go wherever you choose to share them and may contain your customers' details.</p>
  <h2>Purchases</h2>
  <p>If you buy Opero Pro on the web, Paddle.com processes your payment as Merchant of Record and handles your billing details under <a href="https://www.paddle.com/legal/privacy">Paddle's privacy policy</a>; we receive limited purchase information (such as your email, plan and subscription status) to provide your subscription. In-app purchases are processed by Apple or Google.</p>
  <h2>Your customers' data</h2>
  <p>You control the personal data you record about your customers and should use Opero in line with the data-protection laws that apply to you.</p>
  <h2>Retention and deletion</h2>
  <p>Data stays on your device until you delete it in the app (Data &amp; backup → Delete all data) or uninstall Opero. For purchase records held by Paddle, contact us or Paddle.</p>
  <h2>This website</h2>
  <p>This site has no analytics, no cookies and no third-party scripts. Our host may keep standard server logs (such as IP address) for security.</p>
  <h2>Changes and contact</h2>
  <p>If we add optional cloud features or analytics, we will update this policy and ask for consent where required. Contact: <a href="mailto:${SITE.supportEmail}">${SITE.supportEmail}</a>. Operator: ${SITE.operator}.</p>
</div>
`;

const refunds = `
<div class="wrap doc">
  <p class="overline">Legal</p>
  <h1>Refund Policy</h1>
  <p class="muted">Last updated ${SITE.updated}</p>
  <h2>Web purchases (Paddle)</h2>
  <p>If you're not satisfied with Opero Pro, you can request a full refund within <strong>14 days</strong> of your first purchase or of a renewal charge. Refunds for web purchases are processed by Paddle.com, our Merchant of Record. To request one, contact Paddle via the link in your purchase receipt email or at <a href="https://paddle.net">paddle.net</a>, or email us at <a href="mailto:${SITE.supportEmail}">${SITE.supportEmail}</a> and we'll help.</p>
  <p>When you cancel, your subscription stays active until the end of the period you've paid for and won't renew. Where consumer law gives you additional rights, those rights apply.</p>
  <h2>App Store and Google Play purchases</h2>
  <p>Subscriptions bought inside the iPhone or Android app are billed by Apple or Google, and refunds are handled by them: request an Apple refund at reportaproblem.apple.com, or a Google Play refund from your Play Store order history.</p>
  <h2>Your data</h2>
  <p>A refund or cancellation never deletes your business records. You keep full access to existing records and exports on the Free plan.</p>
</div>
`;

const support = `
<div class="wrap doc">
  <p class="overline">Support</p>
  <h1>Contact &amp; Support</h1>
  <p class="lead">We're here to help with the app, your subscription, or anything on this site.</p>
  <h2>Email</h2>
  <p><a href="mailto:${SITE.supportEmail}">${SITE.supportEmail}</a> — we aim to reply within two business days. Please include the diagnostic line from <em>More → Help &amp; support → Copy diagnostic info</em> (it contains no business or customer data).</p>
  <h2>Billing</h2>
  <p>Web subscriptions are managed through Paddle — use the link in your receipt email to update payment details, cancel, or request a refund. App Store and Google Play subscriptions are managed in your store account.</p>
  <h2>Your business data</h2>
  <p>Opero keeps your records on your device. To move to a new phone, export a backup in <em>More → Data &amp; backup</em> and restore it on the new device.</p>
  <h2>Common questions</h2>
  <details><summary>A payment was recorded twice</summary><p>Open the invoice, tap the payment in Payment history and choose Reverse. The original stays in the history next to the correction.</p></details>
  <details><summary>I made a mistake on an issued invoice</summary><p>Issued documents are locked to keep your records trustworthy. Duplicate it to make a corrected draft, then void the original (reverse any payments first).</p></details>
  <details><summary>A reminder didn't appear</summary><p>Check More → Reminders &amp; notifications. Focus modes and battery saving can delay alerts; overdue tasks always appear on Today.</p></details>
</div>
`;

const notFound = `<div class="wrap doc"><h1>Page not found</h1><p><a href="/">Back to Opero</a></p></div>`;

const pages = [
  { file: 'index.html', title: 'Opero — Quotes, invoices and follow-ups for freelancers', description: 'Say or type what you agreed with a client. Opero prepares the quote and the reminder; you review and confirm. Works offline, no account needed.', body: home },
  { file: 'pricing.html', title: 'Pricing — Opero', description: `Free plan, or Opero Pro for ${SITE.monthly}/month or ${SITE.annual}/year.`, body: pricing },
  { file: 'terms.html', title: 'Terms of Service — Opero', description: 'Terms of Service for the Opero app and website.', body: terms },
  { file: 'privacy.html', title: 'Privacy Policy — Opero', description: 'How Opero handles information.', body: privacy },
  { file: 'refunds.html', title: 'Refund Policy — Opero', description: 'Refunds for Opero Pro subscriptions.', body: refunds },
  { file: 'support.html', title: 'Contact & Support — Opero', description: 'Get help with Opero.', body: support },
  { file: '404.html', title: 'Not found — Opero', description: 'Page not found.', body: notFound },
];
for (const p of pages) out(p.file, page({ ...p, current: p.file }));
console.log(`Built ${pages.length} pages into site/`);
