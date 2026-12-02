#!/usr/bin/env node
/**
 * Renders the three identity concepts side by side at app-icon and 24 px sizes, in color and
 * monochrome, so small-size legibility can be compared. Output: assets/brand/concepts/.
 *
 *   node scripts/brand/concepts.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const p = JSON.parse(readFileSync(join(root, 'assets/brand/palette.json'), 'utf8'));
const outDir = join(root, 'assets/brand/concepts');
mkdirSync(outDir, { recursive: true });

const rad = (d) => (d * Math.PI) / 180;
const pt = (r, d) => [50 + r * Math.cos(rad(d)), 50 + r * Math.sin(rad(d))];

/** Each concept draws on a 100×100 grid with a foreground and accent color. */
const concepts = {
  loop: {
    name: 'A · The Loop (selected)',
    draw: (fg, ac) => {
      const [sx, sy] = pt(30, -7);
      const [ex, ey] = pt(30, 277);
      const [dx, dy] = pt(30, -45);
      return `<path d="M ${sx} ${sy} A 30 30 0 1 1 ${ex} ${ey}" fill="none" stroke="${fg}" stroke-width="14" stroke-linecap="round"/><circle cx="${dx}" cy="${dy}" r="7.5" fill="${ac}"/>`;
    },
  },
  ledger: {
    name: 'B · Open ledger',
    draw: (fg, ac) =>
      `<path d="M50 30 C 40 24, 26 23, 16 26 L 16 74 C 26 71, 40 72, 50 78 Z" fill="none" stroke="${fg}" stroke-width="7" stroke-linejoin="round"/>` +
      `<path d="M50 30 C 60 24, 74 23, 84 26 L 84 74 C 74 71, 60 72, 50 78 Z" fill="none" stroke="${fg}" stroke-width="7" stroke-linejoin="round"/>` +
      `<path d="M58 42 L 76 40 M58 52 L 76 50 M58 62 L 70 61" stroke="${ac}" stroke-width="5" stroke-linecap="round"/>`,
  },
  fold: {
    name: 'C · Folded document',
    draw: (fg, ac) =>
      `<path d="M26 16 H 60 L 76 32 V 84 H 26 Z" fill="none" stroke="${fg}" stroke-width="8" stroke-linejoin="round"/>` +
      `<path d="M60 16 V 32 H 76" fill="none" stroke="${fg}" stroke-width="8" stroke-linejoin="round"/>` +
      `<path d="M37 58 L 46 67 L 64 47" fill="none" stroke="${ac}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
};

const icon = (draw, size, bg, fg, ac) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100"><rect width="100" height="100" fill="${bg}"/><g transform="translate(18 18) scale(0.64)">${draw(fg, ac)}</g></svg>`;

const W = 1500;
const H = 760;
const tiles = [];
let x = 60;
for (const [key, c] of Object.entries(concepts)) {
  writeFileSync(join(outDir, `${key}.svg`), icon(c.draw, 1024, p.spruceDeep, p.paper, p.signal));
  const big = await sharp(Buffer.from(icon(c.draw, 1024, p.spruceDeep, p.paper, p.signal))).resize(300, 300).png().toBuffer();
  const small = await sharp(Buffer.from(icon(c.draw, 24, p.spruceDeep, p.paper, p.signal)), { density: 72 }).resize(24, 24).png().toBuffer();
  const smallUp = await sharp(small).resize(96, 96, { kernel: 'nearest' }).png().toBuffer();
  const mono = await sharp(Buffer.from(icon(c.draw, 1024, p.paper, p.ink, p.ink))).resize(140, 140).png().toBuffer();
  tiles.push({ input: big, left: x, top: 120 }, { input: small, left: x, top: 460 }, { input: smallUp, left: x + 44, top: 440 }, { input: mono, left: x + 160, top: 440 });
  x += 480;
}
const labels = Object.values(concepts)
  .map((c, i) => `<text x="${60 + i * 480}" y="90" font-family="Helvetica, Arial" font-size="28" font-weight="700" fill="${p.ink}">${c.name}</text>`)
  .join('');
const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${p.paper}"/>${labels}
<text x="60" y="${H - 110}" font-family="Helvetica, Arial" font-size="20" fill="#52645B">Top: app icon (300 px). Bottom: actual 24 px, 24 px enlarged ×4 (pixels visible), and monochrome.</text>
<text x="60" y="${H - 76}" font-family="Helvetica, Arial" font-size="20" fill="#52645B">A stays distinctive at 24 px and in one colour. B's ruled lines merge into a block at 24 px; C reads as a generic file-and-check icon used by many apps.</text></svg>`;
await sharp(Buffer.from(sheet)).composite(tiles).png().toFile(join(outDir, 'concept-comparison.png'));
console.log('Wrote assets/brand/concepts/');
