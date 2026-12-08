#!/usr/bin/env node
/**
 * Builds the static website for operopro.app into site/ (deployed by
 * .github/workflows/pages.yml). Plain HTML + CSS, no tracking, no cookies.
 *
 *   node scripts/site/build-site.mjs
 *
 * Business details live in SITE below — keep them accurate; Paddle reviews these pages.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { toolLinks, toolPages, toolsScript } from './tools-pages.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = (f, html) => {
  mkdirSync(dirname(join(root, 'site', f)), { recursive: true });
  writeFileSync(join(root, 'site', f), html);
};
/** Public URL path for a built file: index pages end in a slash. */
const urlPath = (file) => file.replace(/(^|\/)index\.html$/, '$1');

const SITE = {
  domain: 'operopro.app',
  name: 'Opero',
  tagline: 'Your business, handled.',
  supportEmail: 'support@operopro.app',
  // Legal operator name shown in Terms/Privacy. Set to the registered business or sole trader name.
  operator: process.env.OPERO_LEGAL_NAME || 'Opero',
  updated: '8 December 2026',
  // Keep in sync with src/features/billing/plans.ts (docs/DECISIONS.md D-036).
  monthly: 'US$9.99',
  annual: 'US$79.99',
  annualPerMonth: 'US$6.67',
  free: { customers: 10, documents: 10, ai: 20 },
  proAi: 300,
};

/**
 * Paddle web checkout (scripts/site/paddle.json; env vars override for one-off builds).
 *   OPERO_PADDLE_CLIENT_TOKEN  public client-side token (live_… or test_…), safe to publish
 *   OPERO_PADDLE_PRICE_MONTHLY / OPERO_PADDLE_PRICE_ANNUAL  price ids (pri_…)
 *   OPERO_PADDLE_PUBLIC_CHECKOUT=true|false  overrides publicCheckout
 * Public pages get the Upgrade button only with publicCheckout=true — turn that on once a
 * purchase is tested end to end (buy → code on thanks.html → app unlocks Pro). The unlisted
 * checkout-test.html is only built while publicCheckout is on. Web sales are off (D-038).
 */
const paddleFile = JSON.parse(readFileSync(join(root, 'scripts', 'site', 'paddle.json'), 'utf8'));
const PADDLE = {
  token: process.env.OPERO_PADDLE_CLIENT_TOKEN || paddleFile.clientToken || '',
  monthly: process.env.OPERO_PADDLE_PRICE_MONTHLY || paddleFile.priceMonthly || '',
  annual: process.env.OPERO_PADDLE_PRICE_ANNUAL || paddleFile.priceAnnual || '',
};
const paddleConfigured = Boolean(PADDLE.token && PADDLE.monthly && PADDLE.annual);
const publicCheckout = (process.env.OPERO_PADDLE_PUBLIC_CHECKOUT ?? String(paddleFile.publicCheckout ?? false)) === 'true';
const checkoutOn = paddleConfigured && publicCheckout;
for (const id of [PADDLE.monthly, PADDLE.annual]) if (id && !/^pri_[a-z0-9]{26}$/.test(id)) throw new Error(`Paddle price id looks wrong: ${id}`);
if (PADDLE.token && !/^(live|test)_[A-Za-z0-9]+$/.test(PADDLE.token)) throw new Error('OPERO_PADDLE_CLIENT_TOKEN must be a Paddle client-side token (live_… or test_…).');

const icon = {
  sun: '<svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5"/></svg>',
};

/** Illustrative QR-style pattern for mockups (not a scannable code). */
function qrSvg() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const n = 21;
  const cells = [];
  const inFinder = (x, y) => [[0, 0], [14, 0], [0, 14]].some(([fx, fy]) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!inFinder(x, y) && rnd() > 0.52) cells.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
  const f = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3"/>`;
  return `<svg class="qr" viewBox="0 0 21 21" shape-rendering="crispEdges" fill="#0E2A23" aria-hidden="true">${cells.join('')}${f(0, 0)}${f(14, 0)}${f(0, 14)}</svg>`;
}

const page = ({ file, title, description, body, current, nav, checkout = false, noindex = false }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">${noindex ? '\n<meta name="robots" content="noindex, nofollow">' : ''}
<link rel="canonical" href="https://${SITE.domain}/${urlPath(file)}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="https://${SITE.domain}/assets/img/og.png">
<meta property="og:type" content="website">
<meta name="theme-color" content="#F5F7FB" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#080D1A" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/assets/img/favicon.png">
<link rel="apple-touch-icon" href="/assets/img/app-icon.png">
<script>
(function () {
  var d = document.documentElement, t = null;
  try { t = localStorage.getItem('opero-theme'); } catch (e) {}
  if (t === 'light' || t === 'dark') d.setAttribute('data-theme', t);
  d.classList.add('js');
  var m = window.matchMedia('(prefers-color-scheme: dark)');
  function resolve() { d.setAttribute('data-resolved', d.getAttribute('data-theme') || (m.matches ? 'dark' : 'light')); }
  resolve();
  if (m.addEventListener) m.addEventListener('change', resolve);
  window.__operoResolveTheme = resolve;
})();
</script>
<link rel="stylesheet" href="/assets/site.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site"><div class="wrap">
  <a class="brand" href="/" aria-label="Opero home"><img src="/assets/img/opero-symbol.svg" alt=""><span class="wordmark">opero</span></a>
  <nav class="top" aria-label="Main">
    ${[['/#features', 'Features', ''], ['/#how', 'How it works', ''], ['/tools/', 'Free tools', 'tools'], ['/pricing.html', 'Pricing', 'pricing.html'], ['/#faq', 'FAQ', ''], ['/support.html', 'Support', 'support.html']]
      .map(([href, label, f]) => `<a href="${href}"${f && (current === f || nav === f) ? ' aria-current="page"' : ''}>${label}</a>`)
      .join('')}
  </nav>
  <button class="icon-btn" type="button" data-theme-toggle aria-label="Switch between light and dark theme">${icon.sun}${icon.moon}</button>
  <a class="button primary sm" href="/pricing.html">Get Opero</a>
</div></header>
<main id="main">
${body}
</main>
<footer class="site"><div class="wrap">
  <div><span class="wordmark">opero</span><p class="small">${SITE.tagline}<br>© 2026 ${SITE.name}. All rights reserved.</p></div>
  <nav aria-label="Legal and support">
    <a href="/tools/">Free business tools</a><a href="/pricing.html">Pricing</a><a href="/support.html">Contact &amp; Support</a><a href="/privacy.html">Privacy Policy</a><a href="/terms.html">Terms of Service</a><a href="/refunds.html">Refund Policy</a>
  </nav>
  <div>
    <p class="small" id="theme-label" style="margin:0 0 8px">Theme</p>
    <div class="theme-switch" role="group" aria-labelledby="theme-label">
      <button type="button" data-theme-set="system">System</button><button type="button" data-theme-set="light">Light</button><button type="button" data-theme-set="dark">Dark</button>
    </div>
  </div>
</div></footer>
${checkout ? `<script src="https://cdn.paddle.com/paddle/v2/paddle.js"></script>
<script>
  if (window.Paddle) Paddle.Initialize({
    token: ${JSON.stringify(PADDLE.token)},
    eventCallback: function (e) {
      // After payment, show the buyer their Opero Pro code (the transaction id).
      if (e && e.name === 'checkout.completed' && e.data && e.data.transaction_id) {
        setTimeout(function () { Paddle.Checkout.close(); location.href = '/thanks.html?txn=' + encodeURIComponent(e.data.transaction_id); }, 1200);
      }
    },
  });
  ${PADDLE.token.startsWith('test_') ? "Paddle.Environment.set('sandbox');" : ''}
  window.__operoCheckout = function (period) {
    if (!window.Paddle) { alert('Checkout couldn’t load. Turn off content blockers for operopro.app, reload the page and try again.'); return; }
    var opts = {
      items: [{ priceId: period === 'annual' ? ${JSON.stringify(PADDLE.annual)} : ${JSON.stringify(PADDLE.monthly)}, quantity: 1 }],
      settings: { displayMode: 'overlay', theme: document.documentElement.getAttribute('data-resolved') === 'dark' ? 'dark' : 'light', allowLogout: true },
    };
    // Optional ?discount=CODE pre-fills a Paddle discount code (e.g. a 100% test code).
    var dc = /[?&]discount=([A-Za-z0-9_-]{1,64})(?:&|$)/.exec(location.search);
    if (dc) opts.discountCode = dc[1];
    Paddle.Checkout.open(opts);
  };
</script>` : ''}
<script>
(function () {
  var d = document.documentElement;
  function stored() { try { return localStorage.getItem('opero-theme') || 'system'; } catch (e) { return 'system'; } }
  function apply(choice) {
    try { choice === 'system' ? localStorage.removeItem('opero-theme') : localStorage.setItem('opero-theme', choice); } catch (e) {}
    choice === 'system' ? d.removeAttribute('data-theme') : d.setAttribute('data-theme', choice);
    window.__operoResolveTheme();
    document.querySelectorAll('[data-theme-set]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-theme-set') === choice)); });
  }
  document.querySelectorAll('[data-theme-set]').forEach(function (b) { b.addEventListener('click', function () { apply(b.getAttribute('data-theme-set')); }); });
  document.querySelectorAll('[data-theme-toggle]').forEach(function (b) { b.addEventListener('click', function () { apply(d.getAttribute('data-resolved') === 'dark' ? 'light' : 'dark'); }); });
  apply(stored());

  document.querySelectorAll('.plans').forEach(function (plans) {
    var group = plans.parentNode.querySelector('.billing-toggle');
    if (!group) return;
    group.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        plans.setAttribute('data-billing', b.getAttribute('data-billing'));
        group.querySelectorAll('button').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      });
    });
  });
  document.querySelectorAll('[data-checkout]').forEach(function (b) {
    b.addEventListener('click', function () {
      var plans = b.closest('.plans');
      if (window.__operoCheckout) window.__operoCheckout(plans ? plans.getAttribute('data-billing') : 'annual');
    });
  });

  var els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('in'); }); return; }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px' });
  els.forEach(function (e) { io.observe(e); });
})();
</script>
</body>
</html>
`;

// ---------------------------------------------------------------------------
const plansBlockFor = (withCheckout) => `
<div class="billing-toggle" role="group" aria-label="Billing period">
  <button type="button" data-billing="annual" aria-pressed="true">Yearly <span class="save">· save 33%</span></button>
  <button type="button" data-billing="monthly" aria-pressed="false">Monthly</button>
</div>
<div class="plans" data-billing="annual">
  <div class="plan">
    <h3>Free</h3>
    <div class="price">$0</div>
    <p class="muted" style="margin:0">For getting started and lighter months.</p>
    <ul>
      <li>Voice and typed capture, offline</li>
      <li>${SITE.free.customers} active customers</li>
      <li>${SITE.free.documents} issued quotes or invoices a month · unlimited drafts</li>
      <li>Tasks, reminders and follow-ups</li>
      <li>Your logo on branded PDFs</li>
      <li>Send on WhatsApp, email, Telegram and more</li>
      <li>Profit and margin on every quote</li>
      <li>Opero AI: ${SITE.free.ai} captures a month to try it</li>
      <li>Full backup and export, always</li>
    </ul>
    <a class="button ghost" href="/#get">Start free</a>
  </div>
  <div class="plan pro">
    <h3>Opero Pro <span class="badge">Best value</span></h3>
    <div data-period="annual"><div class="price">${SITE.annual.replace('US', '')}<small> / year</small></div><p class="muted" style="margin:0">That's ${SITE.annualPerMonth.replace('US', '')} a month, billed yearly.</p></div>
    <div data-period="monthly"><div class="price">${SITE.monthly.replace('US', '')}<small> / month</small></div><p class="muted" style="margin:0">Billed monthly. Cancel anytime.</p></div>
    <ul>
      <li>Everything in Free</li>
      <li>Unlimited customers and issued documents</li>
      <li>Payment links and QR codes on invoices</li>
      <li>Deposits and recurring invoice drafts</li>
      <li>Chase list: who owes you, and a ready reminder</li>
      <li>Expenses, profit by customer and CSV reports</li>
      <li>Opero AI: ${SITE.proAi} captures a month</li>
    </ul>
    ${withCheckout
      ? '<button class="button primary" type="button" data-checkout>Upgrade to Pro</button>'
      : '<a class="button primary" href="/#get">Get the Android app</a>'}
    <p class="fine">${withCheckout
      ? 'Renews automatically until cancelled. Cancel anytime and keep Pro until the end of the period you paid for. Prices in US dollars; tax may apply at checkout.'
      : 'Opero Pro is bought inside the Android app with Google Play, which shows the price in your currency. Manage or cancel it any time in your Google Play subscriptions. While Opero is in beta, every feature is free.'}</p>
  </div>
</div>
<div class="table-scroll">
<table class="compare">
  <thead><tr><th scope="col">Compare plans</th><th scope="col">Free</th><th scope="col">Pro</th></tr></thead>
  <tbody>
    <tr><td>Capture by voice or text, works offline</td><td class="yes">✓</td><td class="yes">✓</td></tr>
    <tr><td>Active customers</td><td>${SITE.free.customers}</td><td class="yes">Unlimited</td></tr>
    <tr><td>Issued quotes and invoices</td><td>${SITE.free.documents} a month</td><td class="yes">Unlimited</td></tr>
    <tr><td>Drafts, tasks, reminders and notes</td><td>Unlimited</td><td class="yes">Unlimited</td></tr>
    <tr><td>Branded PDFs with your logo</td><td class="yes">✓</td><td class="yes">✓</td></tr>
    <tr><td>Send on WhatsApp, email, Telegram and more</td><td class="yes">✓</td><td class="yes">✓</td></tr>
    <tr><td>Profit and margin on quotes, business calculators</td><td class="yes">✓</td><td class="yes">✓</td></tr>
    <tr><td>Payment link and QR on invoices</td><td>—</td><td class="yes">✓</td></tr>
    <tr><td>Deposits and recurring drafts</td><td>—</td><td class="yes">✓</td></tr>
    <tr><td>Expenses, profit and CSV reports</td><td>—</td><td class="yes">✓</td></tr>
    <tr><td>Opero AI captures (optional)</td><td>${SITE.free.ai} a month</td><td class="yes">${SITE.proAi} a month</td></tr>
    <tr><td>Backup and export</td><td class="yes">Always</td><td class="yes">Always</td></tr>
  </tbody>
</table>
</div>`;

const plansBlock = plansBlockFor(checkoutOn);

const faqItems = [
  ['Does Opero send invoices or messages for me?', 'No. Tap Send and pick WhatsApp, email, Telegram, a text message or any other app: Opero attaches the PDF and writes an editable message with the amount and payment link, then opens that app. You press send yourself — nothing goes to a client without you.'],
  ['Do I need the internet or an account?', 'No account is needed and every core workflow works offline: capture, customers, quotes, invoices, payments and reminders. Your records live on your phone.'],
  ['What is Opero AI?', 'An optional helper for longer or messier instructions. It is off by default. When you turn it on, only the text of your capture is sent to understand it; Opero then checks the result against your own words, so it can’t invent a price, email or date. You review everything before it is saved.'],
  ['Can I add my logo and payment details?', 'Yes. Add your logo, address, tax ID, payment instructions and a payment link (Stripe, PayPal, Wise or your bank’s page) in Business settings. They appear on every PDF, with a QR code for the link.'],
  ['Which currencies and countries work?', 'Any ISO currency, including zero- and three-decimal ones, with dates in your business time zone. Amounts in different currencies are never added together. Opero does not give tax or legal advice.'],
  ['How much does it cost?', `Opero is free while it is in beta. After that, the Free plan stays free and Pro costs ${SITE.monthly} a month or ${SITE.annual} a year. Your records and exports are never locked, on any plan.`],
  ['When can I download it?', 'Opero is in testing on Android now and coming to Google Play and the App Store. Email us to join the Android beta.'],
];

const faqBlock = (heading = 'Questions people ask first.') => `
<div class="faq">
  <div>
    <p class="eyebrow">FAQ</p>
    <h2 class="display" style="font-size:clamp(32px,4vw,48px)">${heading}</h2>
    <p class="muted" style="margin-top:18px">Something else? <a href="mailto:${SITE.supportEmail}">Ask us</a>.</p>
  </div>
  <div>
    ${faqItems.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('\n    ')}
  </div>
</div>`;

const betaMail = `mailto:${SITE.supportEmail}?subject=${encodeURIComponent('Join the Opero Android beta')}&body=${encodeURIComponent('Hi, I’d like to try Opero. The Google account I use on my Android phone is: ')}`;

const home = `
<section class="hero" style="padding-top:72px">
  <div class="wrap">
    <div>
      <p class="eyebrow">Voice-first business assistant for freelancers</p>
      <h1>Say what you agreed. <span class="serif">Get paid.</span></h1>
      <p class="lead">Tell Opero about the job in one sentence. It drafts the quote or invoice with your logo and payment link, adds the client, and reminds you to follow up. You check it, tap confirm, and send it on WhatsApp or email.</p>
      <div class="actions">
        <a class="button primary" href="${betaMail}">Join the Android beta</a>
        <a class="textlink" href="/pricing.html">See what's free →</a>
      </div>
      <ul class="checks">
        <li>No account needed</li><li>Works offline</li><li>You approve every action</li>
      </ul>
    </div>
    <div class="stage" aria-label="Illustration: a spoken sentence becomes a quote and a follow-up in the Opero app">
      <div class="float a"><span class="p-pill">Paid</span><b style="margin-top:6px">INV-0042 · $1,250.00</b><span class="small">Recorded today</span></div>
      <div class="float c">${icon.mic}</div>
      <div class="phone">
        <div class="island"></div>
        <div class="screen">
          <div class="status"><span>9:41</span><span>●●● ▮</span></div>
          <h4>Capture</h4>
          <div class="p-card"><div class="p-quote">“Quote Sarah Malik $750 for a logo refresh and remind me Friday at 10 to follow up.”</div></div>
          <p class="p-label">Opero will</p>
          <div class="p-card">
            <div class="p-row"><div><b>Quote for Sarah Malik</b><span>Logo refresh</span></div><span class="p-num">$750.00</span></div>
            <div class="p-row"><div><b>Follow up on the quote</b><span>Fri 11 Dec · 10:00</span></div><span class="p-pill">Task</span></div>
            <div class="p-row"><div><b>Payment link</b><span>QR code on the PDF</span></div><span class="p-pill">Ready</span></div>
          </div>
          <div class="p-btn">Confirm 3 actions</div>
          <p class="p-label">Get paid</p>
          <div class="p-hero"><small>Outstanding</small><div class="big">$3,480.00</div><span style="color:#C3CFF0;font-size:12px">2 overdue · chase list ready</span></div>
        </div>
      </div>
      <div class="float b"><b>Reminder</b><span class="small">Follow up with Sarah · Fri 10:00</span></div>
    </div>
  </div>
</section>

<div class="wrap">
  <div class="stats reveal">
    <div><strong>1 sentence</strong><span>to draft a quote, a client and a follow-up</span></div>
    <div><strong>0 accounts</strong><span>needed to start — records stay on your phone</span></div>
    <div><strong>100% offline</strong><span>capture, documents, payments and reminders</span></div>
    <div><strong>Any currency</strong><span>exact to the cent, never mixed up</span></div>
  </div>
</div>

<section id="features">
  <div class="wrap">
    <div class="section-head reveal">
      <div><p class="eyebrow">Why Opero</p><h2 class="display">Less admin. More paid invoices.</h2></div>
      <p>The paperwork after a client call takes longer than the call. Opero turns it into one confirm tap, and keeps track of who still owes you.</p>
    </div>
    <div class="features">
      <article class="feature reveal">
        <span class="num">01</span><h3>Speak it once. Opero drafts the rest.</h3>
        <p>Type or say what you agreed. Opero proposes the customer, quote or invoice, task and reminder it heard — and shows what's missing instead of guessing.</p>
        <div class="demo"><div class="p-card"><div class="p-row"><div><b>Invoice Ali Traders</b><span>2 × site visit · PKR 15,000 each</span></div><span class="p-num">PKR 30,000</span></div><div class="p-row"><div><b>Email</b><span>Not given — add it if you like</span></div><span class="p-pill warn">Missing</span></div></div></div>
      </article>
      <article class="feature reveal">
        <span class="num">02</span><h3>Payment links and QR on every invoice.</h3>
        <p>Paste your Stripe, PayPal, Wise or bank payment page once. Every invoice PDF carries the link and a QR code, so clients can pay in seconds.</p>
        <div class="demo"><div class="p-card"><div class="p-row">${qrSvg()}<div style="flex:1"><b>Scan to pay INV-0042</b><span>pay.example.com/your-business</span><div style="margin-top:6px"><span class="p-pill">Deposit due $375.00</span></div></div></div></div></div>
      </article>
      <article class="feature reveal">
        <span class="num">03</span><h3>A chase list that keeps cash moving.</h3>
        <p>See who owes you, sorted by how late they are. One tap opens a polite reminder in your own email or WhatsApp — you choose when to send it.</p>
        <div class="demo"><div class="p-card"><div class="p-row"><div><b>Northwind Studio</b><span>INV-0038 · 12 days overdue</span></div><span class="p-num">$1,800.00</span></div><div class="p-row"><div><b>Sarah Malik</b><span>Deposit · due tomorrow</span></div><span class="p-num">$375.00</span></div></div></div>
      </article>
      <article class="feature reveal">
        <span class="num">04</span><h3>Your brand on every document.</h3>
        <p>Add your logo, business details, tax ID, payment terms and footer. Quotes and invoices are numbered in order, totals are exact, and issued documents are locked.</p>
        <div class="demo"><div class="p-card"><div class="p-row"><div style="display:flex;gap:12px;align-items:center"><span class="logo-swatch">M</span><div><b>Malik Design Co.</b><span>Quote Q-0017 · valid 30 days</span></div></div><span class="p-num">$750.00</span></div></div></div>
      </article>
      <article class="feature reveal">
        <span class="num">05</span><h3>Deposits and recurring work, handled.</h3>
        <p>Ask for 50% upfront, then invoice the balance. Set retainers to draft themselves each month, ready for you to check and issue.</p>
        <div class="demo"><div class="chips"><span class="chip">50% deposit</span><span class="chip">Balance on delivery</span><span class="chip">Monthly retainer · 1st</span><span class="chip">Net 14</span></div></div>
      </article>
      <article class="feature reveal">
        <span class="num">06</span><h3>Know what you actually earned.</h3>
        <p>Log expenses against a job or client, see profit by customer, and export income, outstanding and tax collected as CSV for your accountant.</p>
        <div class="demo"><div class="p-card"><div class="p-row"><div><b>December</b><span>Paid in</span></div><span class="p-num">$6,240.00</span></div><div class="p-row"><div><b>Expenses</b><span>Software, travel</span></div><span class="p-num">−$410.00</span></div><div class="p-row"><div><b>Profit</b><span>Export CSV</span></div><span class="p-num">$5,830.00</span></div></div></div>
      </article>
      <article class="feature reveal">
        <span class="num">07</span><h3>Send it on WhatsApp, email or Telegram.</h3>
        <p>Tap Send on a quote or invoice and pick the app. Opero attaches the PDF and writes the message — amount, due date and payment link — and opens your client's chat. You press send in your own app; Opero never sends anything by itself.</p>
        <div class="demo"><div class="send-list">
          <div class="send-app"><i aria-hidden="true" style="--brand:#25D366">W</i><div><b>WhatsApp</b><span>PDF + message · to +44 7700 900123</span></div></div>
          <div class="send-app"><i aria-hidden="true" style="--brand:#EA4335">@</i><div><b>Email</b><span>PDF attached · Gmail, Outlook…</span></div></div>
          <div class="send-app"><i aria-hidden="true" style="--brand:#26A5E4">T</i><div><b>Telegram</b><span>PDF + message</span></div></div>
          <div class="send-more">Also WhatsApp Business, text message, Slack and more</div>
        </div></div>
      </article>
      <article class="feature reveal">
        <span class="num">08</span><h3>See your profit before you send the quote.</h3>
        <p>Add what each line costs you and Opero shows your profit and margin as you quote — so you never win a job that loses money. Your costs stay private: they're never on the PDF.</p>
        <div class="demo"><div class="p-card"><div class="p-row"><div><b>Kitchen fit · Q-0021</b><span>Price before tax</span></div><span class="p-num">$2,050.00</span></div><div class="p-row"><div><b>Your costs</b><span>Only you see this</span></div><span class="p-num">−$1,200.00</span></div><div class="p-row"><div><b>Profit</b><span>41.46% margin</span></div><span class="p-num" style="color:var(--success)">$850.00</span></div></div></div>
      </article>
    </div>
    <p class="small" style="margin-top:16px">Screens and figures are illustrative.</p>
  </div>
</section>

<section class="tour" id="tour" aria-labelledby="tour-title">
  <div class="wrap">
    <div class="section-head reveal"><div><p class="eyebrow">Inside the app</p><h2 class="display" id="tour-title">From quote to sent, in four taps.</h2></div><p>Follow one job: see who owes you, price the quote with your profit in view, issue it, then send it on whichever app your client uses.</p></div>
  </div>
  <div class="tour-rail" tabindex="0" aria-label="App screens, scroll sideways">
    <figure class="tour-item reveal"><span class="tour-step" aria-hidden="true">1</span>
      <div class="phone mini"><div class="island"></div><div class="screen">
        <div class="status"><span>9:41</span><span>●●● ▮</span></div>
        <h4>Today</h4>
        <p class="p-label">Get paid</p>
        <div class="p-hero"><small>Outstanding</small><div class="big">$3,480.00</div><span class="p-hero-meta">2 overdue · 1 deposit due</span></div>
        <div class="p-card" style="margin-top:8px">
          <div class="p-row"><div><b>Northwind Studio</b><span>INV-0038 · 12 days overdue</span></div><span class="p-num">$1,800.00</span></div>
          <div class="p-row"><div><b>Sarah Malik</b><span>Deposit · due tomorrow</span></div><span class="p-num">$375.00</span></div>
          <div class="p-row"><div><b>Ali Traders</b><span>Quote · waiting 5 days</span></div><span class="p-num">PKR 30,000</span></div>
        </div>
        <p class="p-label">Upcoming</p>
        <div class="p-card"><div class="p-row"><div><b>Follow up with Omar</b><span>Fri 11 Dec · 10:00</span></div><span class="p-pill">Task</span></div></div>
      </div></div>
      <figcaption><b>Today</b> Who owes you, sorted by how late — and what to do next.</figcaption>
    </figure>
    <figure class="tour-item reveal"><span class="tour-step" aria-hidden="true">2</span>
      <div class="phone mini"><div class="island"></div><div class="screen">
        <div class="status"><span>9:41</span><span>●●● ▮</span></div>
        <h4>Quote</h4>
        <p class="p-sub">Draft · Kitchen fit · Omar Haddad</p>
        <p class="p-label">Line items</p>
        <div class="p-card">
          <div class="p-row"><div><b>Kitchen fit</b><span>1 × $2,000.00</span></div><span class="p-num">$2,000.00</span></div>
          <div class="p-row"><div><b>Callout</b><span>1 × $50.00</span></div><span class="p-num">$50.00</span></div>
        </div>
        <p class="p-label">Your profit</p>
        <div class="p-card">
          <div class="p-row"><div><span>Price before tax</span></div><span class="p-num">$2,050.00</span></div>
          <div class="p-row"><div><span>Your costs</span></div><span class="p-num">−$1,200.00</span></div>
          <div class="p-row"><div><b style="font-size:15px">Profit</b><span>41.46% margin</span></div><span class="p-num p-good">$850.00</span></div>
        </div>
        <p class="p-note">Only you see this. It isn't on the PDF.</p>
        <div class="p-btn">Issue quote</div>
      </div></div>
      <figcaption><b>Price it</b> Your profit and margin as you quote. Costs stay private.</figcaption>
    </figure>
    <figure class="tour-item reveal"><span class="tour-step" aria-hidden="true">3</span>
      <div class="phone mini"><div class="island"></div><div class="screen">
        <div class="status"><span>9:41</span><span>●●● ▮</span></div>
        <h4>Q-0021</h4>
        <p class="p-sub">Quote · Omar Haddad · <span class="p-pill">Issued</span></p>
        <div class="p-hero"><small>Quote total</small><div class="big">$2,050.00</div><span class="p-hero-meta">Valid until 7 January 2027</span></div>
        <p class="p-label">Breakdown</p>
        <div class="p-card">
          <div class="p-row"><div><span>Kitchen fit · 1 × 2,000.00</span></div><span class="p-num">2,000.00</span></div>
          <div class="p-row"><div><span>Callout · 1 × 50.00</span></div><span class="p-num">50.00</span></div>
          <div class="p-row"><div><b>Quote total</b></div><span class="p-num">USD 2,050.00</span></div>
        </div>
        <div class="p-btn p-send">Send quote <span aria-hidden="true">↗</span></div>
        <p class="p-link">Mark as sent</p>
      </div></div>
      <figcaption><b>Issue and send</b> One blue button: Send quote.</figcaption>
    </figure>
    <figure class="tour-item reveal"><span class="tour-step" aria-hidden="true">4</span>
      <div class="phone mini"><div class="island"></div><div class="screen">
        <div class="status"><span>9:41</span><span>●●● ▮</span></div>
        <h4>Send quote</h4>
        <p class="p-sub">Quote Q-0021 · Omar Haddad</p>
        <p class="p-label">Send with</p>
        <div class="p-card p-apps">
          <div class="p-app"><i aria-hidden="true" style="--brand:#25D366">W</i><div><b>WhatsApp</b><span>PDF + message · to +1 415 555 0142</span></div><span class="p-chev" aria-hidden="true">›</span></div>
          <div class="p-app"><i aria-hidden="true" style="--brand:#128C7E">B</i><div><b>WhatsApp Business</b><span>PDF + message</span></div><span class="p-chev" aria-hidden="true">›</span></div>
          <div class="p-app"><i aria-hidden="true" style="--brand:#EA4335">@</i><div><b>Email</b><span>PDF attached · Gmail, Outlook…</span></div><span class="p-chev" aria-hidden="true">›</span></div>
          <div class="p-app"><i aria-hidden="true" style="--brand:#26A5E4">T</i><div><b>Telegram</b><span>PDF + message</span></div><span class="p-chev" aria-hidden="true">›</span></div>
          <div class="p-app"><i aria-hidden="true" style="--brand:#0B7A45">✉</i><div><b>Text message</b><span>Message with link</span></div><span class="p-chev" aria-hidden="true">›</span></div>
          <div class="p-app"><i aria-hidden="true" style="--brand:#4A154B">+</i><div><b>Slack &amp; more apps</b><span>Share menu</span></div><span class="p-chev" aria-hidden="true">›</span></div>
        </div>
        <p class="p-label">Message</p>
        <div class="p-card p-msg">Hi Omar, here's quote Q-0021 for Kitchen fit: USD 2,050.00, valid until 7 Jan 2027. The PDF is attached. Just reply to go ahead…</div>
      </div></div>
      <figcaption><b>Pick any app</b> WhatsApp, email, Telegram, SMS, Slack — PDF and message ready.</figcaption>
    </figure>
    <figure class="tour-item reveal">
      <div class="phone mini"><div class="island"></div><div class="screen">
        <div class="status"><span>9:41</span><span>●●● ▮</span></div>
        <h4>Business tools</h4>
        <div class="p-seg"><span>Margin</span><span class="on">Job</span><span>Rate</span><span>Tax</span></div>
        <div class="p-fields">
          <div><small>Hours</small><b>7.5</b></div><div><small>Cost of an hour</small><b>40.00</b></div>
          <div><small>Materials</small><b>150.00</b></div><div><small>Other costs</small><b>50.00</b></div>
          <div><small>Margin %</small><b>37.5</b></div><div><small>Tax %</small><b>20</b></div>
        </div>
        <div class="p-hero" style="margin-top:10px"><small>Quote (before tax)</small><div class="big">$800.00</div><span class="p-hero-meta">Profit $300.00 on $500.00 of costs</span></div>
        <div class="p-card" style="margin-top:8px"><div class="p-row"><div><b>Customer pays</b></div><span class="p-num">$960.00</span></div></div>
      </div></div>
      <figcaption><b>Business tools</b> Price a job, set your rate, find break-even.</figcaption>
    </figure>
  </div>
  <div class="wrap"><p class="small">Screens are drawn from the app's design; names and figures are illustrative. Opero opens your own app — you press send.</p></div>
</section>

<section class="band" id="how">
  <div class="wrap">
    <div class="section-head reveal"><div><p class="eyebrow">How it works</p><h2 class="display">Done in three steps.</h2></div><p>No setup wizard to finish first. Add your business details when you're ready.</p></div>
    <div class="steps">
      <div class="step reveal"><h3>Capture</h3><p>After a call, tap the mic or type one sentence: who, what, how much, and when to follow up.</p></div>
      <div class="step reveal"><h3>Review</h3><p>Opero lists each action with its own Edit. Amounts show their currency, dates show your time zone. Cancel creates nothing.</p></div>
      <div class="step reveal"><h3>Get paid</h3><p>Issue a numbered PDF with your logo and payment QR, send it on WhatsApp or email in one tap, record payments as they land, and get reminded at the right time.</p></div>
    </div>
  </div>
</section>

<section id="privacy">
  <div class="wrap">
    <div class="section-head reveal"><div><p class="eyebrow">Private by design</p><h2 class="display">Your records stay on your phone.</h2></div><p>Opero is local-first. There is no Opero account and no server holding your customer list.</p></div>
    <div class="split">
      <div class="panel reveal">
        <h3>What stays on your device</h3>
        <ul>
          <li>Customers, quotes, invoices, payments and expenses</li>
          <li>Tasks, reminders and notes</li>
          <li>Your logo and business details</li>
          <li>Backups — exported only when you choose</li>
        </ul>
      </div>
      <div class="panel dark reveal">
        <h3>What leaves it — only if you choose</h3>
        <ul>
          <li>PDFs and messages you share from your own apps</li>
          <li>Opero AI (off by default): only the text of a capture, to understand it — never your customer list or documents</li>
          <li>Speech-to-text runs on your phone where supported</li>
          <li>No ads, no trackers, no selling data</li>
        </ul>
      </div>
    </div>
  </div>
</section>

<section class="band" id="pricing">
  <div class="wrap">
    <div class="section-head reveal"><div><p class="eyebrow">Pricing</p><h2 class="display">Start free. Upgrade when it pays for itself.</h2></div><p>Free covers a few jobs a month. Pro is for when Opero is how you run the business.</p></div>
    <div class="reveal">${plansBlock}</div>
  </div>
</section>

<section id="tools">
  <div class="wrap">
    <div class="section-head reveal"><div><p class="eyebrow">Free tools</p><h2 class="display">Price the job before you quote it.</h2></div><p>Free calculators for margin, job price, hourly rate, break-even and VAT — the same maths that runs inside Opero. No sign-up.</p></div>
    <div class="tool-hub compact reveal">${toolLinks.map((t) => `<a class="tool-card" href="${t.href}"><strong>${t.name}</strong><span>${t.blurb}</span></a>`).join('')}</div>
  </div>
</section>

<section id="faq"><div class="wrap reveal">${faqBlock()}</div></section>

<section class="band cta" id="get">
  <div class="wrap reveal">
    <h2>Your business, <span class="serif">handled.</span></h2>
    <p class="lead" style="margin:0 auto 28px;max-width:34em">Opero is in testing on Android. Send us the Google account you use on your phone and we'll add you to the beta.</p>
    <div style="display:flex;justify-content:center;flex-wrap:wrap;gap:16px;align-items:center">
      <a class="button primary" href="${betaMail}">Join the Android beta</a>
      <span class="availability"><i></i> iPhone coming later</span>
    </div>
  </div>
</section>
`;

const pricing = `
<section class="hero simple" style="padding:64px 0 40px">
  <div class="wrap">
    <p class="eyebrow">Pricing</p>
    <h1 style="font-size:clamp(44px,6vw,76px)">Simple plans. <span class="serif">No surprises.</span></h1>
    <p class="lead">Start free. Upgrade when you need more customers, more documents or the tools that get you paid faster. Your records and exports are never locked, on any plan.</p>
  </div>
</section>
<section style="padding-top:24px" id="plans">
  <div class="wrap">
    ${plansBlock}
    <div class="note" style="margin-top:32px">Opero is in beta: every feature is free while we test, and nothing is charged. We'll tell you in the app before paid plans start.</div>
    <h2 style="margin:48px 0 10px;font-size:26px">Who processes payments</h2>
    <p class="muted" style="max-width:70ch">Web purchases of Opero Pro will be processed by our online reseller <strong>Paddle.com</strong>, the Merchant of Record for those orders, which handles billing, tax and refunds. Purchases inside the App Store or Google Play are processed by Apple or Google under their terms. See our <a href="/terms.html">Terms of Service</a> and <a href="/refunds.html">Refund Policy</a>.</p>
  </div>
</section>
<section class="band"><div class="wrap">${faqBlock('Pricing questions.')}</div></section>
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
  <p class="note">Short version: your business records stay on your device. If you turn on the optional Opero AI feature, the text of your Capture instructions is sent to our server to be understood; nothing else is. We don't use analytics, advertising trackers or cookies.</p>
  <h2>What the app stores</h2>
  <p>Your business profile, customers, notes, tasks, quotes, invoices, payments and settings are stored in the app's database on your device. We cannot access them.</p>
  <h2>Opero AI (optional, off by default)</h2>
  <p>If you turn on Opero AI in Settings → Capture &amp; voice, the text of each Capture instruction (what you type, or the text your phone transcribed) and your app language are sent over HTTPS to Opero's server (hosted by Expo's EAS Hosting). The server passes the text to Google's Gemini API to work out what you asked for and returns the result to your device. Your customer list, documents and payment records are not sent. We do not store the text or write it to logs. To limit abuse, the server keeps your IP address in memory for up to one minute; it is not stored.</p>
  <p>We use Google's Gemini API on its free (unpaid) service. Under Google's terms for that service, Google may use the text to provide, improve and develop its products and services, and human reviewers may read it. Do not include passwords, payment card numbers or other sensitive information in Capture while Opero AI is on. You can turn Opero AI off at any time; Capture then works fully on your device.</p>
  <h2>Voice</h2>
  <p>If you choose to record, your device's speech recognition converts speech to text — on the device where supported, otherwise by Apple or Google under their privacy terms. Opero does not store recordings. You can turn off keeping capture text in the app.</p>
  <h2>Notifications, photos and files</h2>
  <p>Reminders are scheduled locally. Photo access is used only if you choose a logo. PDFs, backups and email drafts go wherever you choose to share them and may contain your customers' details.</p>
  <h2>Purchases</h2>
  <p>If you buy Opero Pro on the web, Paddle.com processes your payment as Merchant of Record and handles your billing details under <a href="https://www.paddle.com/legal/privacy">Paddle's privacy policy</a>; we receive limited purchase information (such as your email, plan and subscription status) to provide your subscription. In-app purchases are processed by Apple or Google.</p>
  <h2>Opero Pro codes</h2>
  <p>If you enter an Opero Pro code in the app, the app sends only that code to Opero's server, which asks Paddle whether the subscription is active and returns the status and renewal date. No business records are sent, and the server doesn't store the code. The app re-checks the code about once a day while you're online.</p>
  <h2>Your customers' data</h2>
  <p>You control the personal data you record about your customers and should use Opero in line with the data-protection laws that apply to you.</p>
  <h2>Retention and deletion</h2>
  <p>Data stays on your device until you delete it in the app (Data &amp; backup → Delete all data) or uninstall Opero. For purchase records held by Paddle, contact us or Paddle.</p>
  <h2>This website</h2>
  <p>This site has no analytics and no cookies. Your theme choice (light or dark) is kept in your browser's local storage and never sent to us.${checkoutOn ? ' The pricing and home pages load Paddle.js from Paddle so you can check out; Paddle handles that data under its privacy policy.' : ' It loads no third-party scripts.'} Our host may keep standard server logs (such as IP address) for security.</p>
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

const thanks = `
<div class="wrap doc">
  <p class="eyebrow">Thank you</p>
  <h1>You're on Opero Pro.</h1>
  <p class="lead">Paddle has emailed your receipt. Now unlock Pro in the app with your code.</p>
  <div id="code-box" class="plan pro" style="margin:28px 0" hidden>
    <p class="small" style="margin:0 0 8px">Your Opero Pro code</p>
    <p id="code" style="font:700 clamp(18px,4vw,26px)/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.02em;word-break:break-all;margin:0 0 18px"></p>
    <button class="button primary" type="button" id="copy">Copy code</button>
    <p class="fine">Keep this code somewhere safe — email it to yourself. You'll need it on a new phone.</p>
  </div>
  <div id="no-code" class="note" style="margin:28px 0">We couldn't show your code on this page. Email <a href="mailto:${SITE.supportEmail}">${SITE.supportEmail}</a> with the email address you used at checkout and we'll send it to you.</div>
  <h2>Unlock Pro in the app</h2>
  <ol>
    <li>Open Opero and go to <strong>More → Plans</strong>.</li>
    <li>Tap <strong>Have an Opero Pro code?</strong></li>
    <li>Paste the code and tap <strong>Unlock Pro</strong>.</li>
  </ol>
  <h2>Managing your subscription</h2>
  <p>Paddle.com is the Merchant of Record for this order. To update your card, download invoices or cancel, use the link in your Paddle receipt email or visit <a href="https://paddle.net">paddle.net</a>. Cancelling keeps Pro until the end of the period you paid for. See our <a href="/refunds.html">Refund Policy</a>.</p>
</div>
<script>
(function () {
  var m = /[?&]txn=(txn_[a-z0-9]{26})(?:&|$)/.exec(location.search);
  if (!m) return;
  document.getElementById('code').textContent = m[1];
  document.getElementById('code-box').hidden = false;
  document.getElementById('no-code').hidden = true;
  document.getElementById('copy').addEventListener('click', function () {
    var b = this;
    (navigator.clipboard ? navigator.clipboard.writeText(m[1]) : Promise.reject()).then(function () { b.textContent = 'Copied'; }, function () { b.textContent = 'Select the code above to copy it'; });
  });
})();
</script>
`;

const checkoutTest = `
<section class="hero simple" style="padding:48px 0 24px"><div class="wrap">
  <p class="eyebrow">Internal · checkout test</p>
  <h1 style="font-size:clamp(36px,5vw,56px)">Opero Pro checkout test</h1>
  <p class="lead">Unlisted page for testing the live Paddle checkout before it opens to everyone. Purchases here are real charges.</p>
</div></section>
<section style="padding-top:16px"><div class="wrap">${plansBlockFor(true)}</div></section>
`;

const notFound = `<div class="wrap doc"><h1>Page not found</h1><p><a href="/">Back to Opero</a></p></div>`;

const pages = [
  { file: 'index.html', title: 'Opero — Voice-first quotes, invoices and payment links for freelancers', description: 'Say what you agreed with a client. Opero drafts the quote or invoice with your logo and payment link, adds the client and reminds you to follow up. Works offline, no account needed.', body: home, checkout: checkoutOn },
  { file: 'pricing.html', title: 'Pricing — Opero', description: `Free plan, or Opero Pro for ${SITE.monthly}/month or ${SITE.annual}/year. Free during the beta.`, body: pricing, checkout: checkoutOn },
  { file: 'terms.html', title: 'Terms of Service — Opero', description: 'Terms of Service for the Opero app and website.', body: terms },
  { file: 'privacy.html', title: 'Privacy Policy — Opero', description: 'How Opero handles information.', body: privacy },
  { file: 'refunds.html', title: 'Refund Policy — Opero', description: 'Refunds for Opero Pro subscriptions.', body: refunds },
  { file: 'support.html', title: 'Contact & Support — Opero', description: 'Get help with Opero.', body: support },
  { file: '404.html', title: 'Not found — Opero', description: 'Page not found.', body: notFound },
  { file: 'thanks.html', title: 'Thank you — Opero Pro', description: 'Your Opero Pro code and how to unlock Pro in the app.', body: thanks, noindex: true },
  // The unlisted test page only exists while web sales are on (D-038: Google Play only for now).
  ...(checkoutOn ? [{ file: 'checkout-test.html', title: 'Checkout test — Opero', description: 'Internal checkout test.', body: checkoutTest, checkout: true, noindex: true }] : []),
];
pages.push(...toolPages);
for (const p of pages) out(p.file, page({ ...p, current: p.file }));
out('assets/tools.js', toolsScript(root));

// Search engines: every public page except the 404 and noindex pages.
const listed = pages.filter((p) => !p.noindex && p.file !== '404.html');
out('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${listed.map((p) => `  <url><loc>https://${SITE.domain}/${urlPath(p.file)}</loc></url>`).join('\n')}
</urlset>
`);
out('robots.txt', `User-agent: *\nAllow: /\nDisallow: /thanks.html\n\nSitemap: https://${SITE.domain}/sitemap.xml\n`);
console.log(`Built ${pages.length} pages, sitemap and tools script into site/`);
