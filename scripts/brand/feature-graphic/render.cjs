// Renders the Google Play feature graphic (1024×500 PNG, no transparency) from feature-graphic.html,
// which uses the real app screenshots in site/assets/screens. Run: node scripts/brand/feature-graphic/render.cjs
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(__dirname, 'feature-graphic.html'));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const out = path.join(__dirname, '../../../assets/brand/png/play-feature-graphic-screens-1024x500.png');
  await page.screenshot({ path: out });
  await browser.close();
  console.log('Wrote', out);
})();
