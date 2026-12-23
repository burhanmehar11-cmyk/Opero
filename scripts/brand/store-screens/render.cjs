// Renders Google Play phone screenshots (1080×1920 PNG, 9:16) from store-screens.html, using the real
// app screenshots in site/assets/screens (see docs/BRAND.md "Website screenshots"). Captions only describe
// what the screen shows. Run: node scripts/brand/store-screens/render.cjs
const { chromium } = require('playwright');
const path = require('path');
const SHOTS = [
  { file: '1-capture', img: 'review-light', h: 'One sentence.<br><em>Quote ready.</em>', s: 'Opero drafts the quote, the customer and the follow-up. You review and confirm.', dark: true },
  { file: '2-profit', img: 'quote-light', h: 'See your <em>profit</em><br>before you send', s: 'Add your costs to any line. They never appear on the PDF.', y: '-14%' },
  { file: '3-send', img: 'send-light', h: 'Send on <em>WhatsApp</em>,<br>email or any app', s: 'PDF and message ready. You press send.' },
  { file: '4-get-paid', img: 'chase-light', h: 'Know who <em>owes you</em>', s: 'Overdue invoices, quotes waiting for an answer and one-tap reminders.' },
];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  for (const s of SHOTS) {
    const q = new URLSearchParams({ img: s.img, h: s.h, s: s.s, ...(s.y ? { y: s.y } : {}), ...(s.dark ? { dark: '1' } : {}) });
    await page.goto('file://' + path.join(__dirname, 'store-screens.html') + '?' + q);
    await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
    await page.waitForTimeout(200);
    const out = path.join(__dirname, '../../../assets/brand/play-screens', `${s.file}.png`);
    await page.screenshot({ path: out });
    console.log('Wrote', out);
  }
  await browser.close();
})();
