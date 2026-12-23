// Renders Google Play phone screenshots (1080×1920 PNG, 9:16) from store-screens.html. Every phone and
// pop-out card is a real app screen (site/assets/screens, see docs/BRAND.md "Website screenshots"):
// cards are zoomed regions of those screens, not drawn UI. No ratings or reviews (we have none to quote).
// Run: node scripts/brand/store-screens/render.cjs
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
// The on-dark lockup without its background box, for slide 5.
const LOGO = fs.readFileSync(path.join(__dirname, '../../../assets/brand/svg/opero-lockup-on-dark.svg'), 'utf8').replace(/<\?xml[^>]*>/, '').replace(/<rect[^>]*fill="#080D1A"\/>/, '');
const SHOTS = [
  { file: '1-capture', h: 'Say it once.<br><em>Quote ready.</em>',
    rings: [[300, 520, 420]], dots: [[470, 205, 16]],
    phone: { img: 'review', left: 105, top: 330 },
    bubble: { left: 26, top: 232, width: 400, rot: -2, text: '“Quote Omar Haddad 2,050 for a kitchen fit and remind me Friday at 10”' },
    cards: [{ img: 'review', r: [24, 420, 732, 466], left: 190, top: 590, width: 330, rot: 3 }] },
  { file: '2-profit', h: 'See your <em>profit</em><br>before you quote',
    rings: [[-150, 460, 420]], dots: [[60, 210, 14]],
    phone: { img: 'quote', left: 120, top: 250, rot: 5 },
    cards: [{ img: 'quote', r: [14, 950, 752, 392], left: 18, top: 560, width: 420, rot: -3 }],
    pills: [{ left: 34, top: 796, text: 'Private: never on the PDF', icon: 'lock' }] },
  { file: '3-send', h: 'Send on <em>WhatsApp</em>,<br>email &amp; more',
    rings: [[320, 470, 400]], dots: [[40, 215, 14]],
    phone: { img: 'send', left: 96, top: 252, rot: -5 },
    cards: [
      { img: 'send', r: [14, 590, 752, 128], left: 140, top: 430, width: 388, rot: 3 },
      { img: 'send', r: [14, 858, 752, 128], left: 14, top: 604, width: 376, rot: -2 },
    ] },
  { file: '4-get-paid', h: 'Know who<br><em>owes you</em>',
    rings: [[-140, 560, 400]], dots: [[478, 150, 16]],
    phone: { img: 'chase', left: 105, top: 250 },
    cards: [
      { img: 'chase', r: [14, 524, 752, 188], left: 16, top: 470, width: 430, rot: -3 },
      { img: 'chase', r: [14, 770, 752, 188], left: 104, top: 696, width: 420, rot: 2 },
    ] },
  { file: '5-everything', h: 'Everything to<br><em>get paid</em>', logo: true,
    rings: [[330, -130, 380]], dots: [[60, 180, 14]],
    features: ['Quotes &amp; invoices', 'Your logo on PDFs', 'Payment link &amp; QR', 'Deposits', 'Recurring invoices', 'Payment reminders', 'Expenses &amp; reports', 'Profit calculator', 'Works offline', 'No account needed'] },
];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  for (const s of SHOTS) {
    await page.goto('file://' + path.join(__dirname, 'store-screens.html') + '?' + new URLSearchParams({ cfg: JSON.stringify(s) }));
    if (s.logo) await page.evaluate((svg) => { const el = document.querySelector('.logo'); el.outerHTML = svg.replace('<svg ', '<svg class="logo" '); }, LOGO);
    await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
    await page.waitForTimeout(250);
    const out = path.join(__dirname, '../../../assets/brand/play-screens', `${s.file}.png`);
    await page.screenshot({ path: out });
    console.log('Wrote', path.basename(out));
  }
  await browser.close();
})();
