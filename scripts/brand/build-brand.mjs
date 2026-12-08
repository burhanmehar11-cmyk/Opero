#!/usr/bin/env node
/**
 * Generates every Opero brand asset from code so the identity stays reproducible.
 *
 *   npm run brand
 *
 * Outputs:
 *   assets/brand/svg/*.svg   editable vector masters
 *   assets/brand/png/*.png   raster exports (store icon, feature graphic, previews)
 *   assets/images/*.png      files referenced by app.json (icon, adaptive layers, splash, favicon)
 *
 * The wordmark is set in Fraunces SemiBold (SIL Open Font License 1.1) and converted to
 * outlines, so the SVGs render identically without the font installed.
 */
import { copyFileSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const palette = JSON.parse(readFileSync(join(root, 'assets/brand/palette.json'), 'utf8'));
const out = (p) => {
  const full = join(root, p);
  mkdirSync(dirname(full), { recursive: true });
  return full;
};

// ---------------------------------------------------------------------------
// Symbol: "The Loop" — an open ring (follow-through, a lowercase o) with a
// signal dot resting in the opening (the captured moment). Drawn on a 100×100 grid.
// ---------------------------------------------------------------------------
const RING_R = 30;
const STROKE = 14;
const GAP_CENTER = -45; // degrees, clockwise from +x (SVG y points down) → upper right
const GAP_HALF = 38;
const DOT_R = 7.5;

const rad = (d) => (d * Math.PI) / 180;
const pt = (cx, cy, r, deg) => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))];
const f = (n) => Number(n.toFixed(3));

function symbolParts({ ring, dot, x = 0, y = 0, scale = 1 }) {
  const cx = 50;
  const cy = 50;
  const start = GAP_CENTER + GAP_HALF; // arc runs clockwise from here…
  const end = GAP_CENTER - GAP_HALF + 360; // …all the way round to here
  const [sx, sy] = pt(cx, cy, RING_R, start);
  const [ex, ey] = pt(cx, cy, RING_R, end);
  const [dx, dy] = pt(cx, cy, RING_R, GAP_CENTER);
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(scale)})">
    <path d="M ${f(sx)} ${f(sy)} A ${RING_R} ${RING_R} 0 1 1 ${f(ex)} ${f(ey)}" fill="none" stroke="${ring}" stroke-width="${STROKE}" stroke-linecap="round"/>
    <circle cx="${f(dx)}" cy="${f(dy)}" r="${DOT_R}" fill="${dot}"/>
  </g>`;
}

// Visual bounds of the symbol on its 100-grid (ring outer edge incl. stroke).
const SYMBOL_MIN = 50 - RING_R - STROKE / 2; // 13
const SYMBOL_SIZE = 2 * (RING_R + STROKE / 2); // 74

// ---------------------------------------------------------------------------
// Wordmark
// ---------------------------------------------------------------------------
const fontPath = join(
  root,
  'node_modules/@expo-google-fonts/fraunces/600SemiBold/Fraunces_600SemiBold.ttf',
);
const font = opentype.parse(readFileSync(fontPath).buffer.slice(0));
const WORD = 'opero';
const FONT_SIZE = 100;
const TRACKING = -0.012; // em

function wordmarkPath(x, baseline, size = FONT_SIZE) {
  let cursor = x;
  const parts = [];
  const glyphs = [...WORD].map((c) => font.charToGlyph(c));
  glyphs.forEach((g, i) => {
    const p = g.getPath(cursor, baseline, size);
    parts.push(p.toPathData(3));
    let adv = (g.advanceWidth / font.unitsPerEm) * size;
    if (i < glyphs.length - 1) {
      adv += (font.getKerningValue(g, glyphs[i + 1]) / font.unitsPerEm) * size;
      adv += TRACKING * size;
    }
    cursor += adv;
  });
  return { d: parts.join(' '), width: cursor - x };
}

// Measure the wordmark's ink bounds at FONT_SIZE with baseline 0.
const measure = (() => {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let cursor = 0;
  const glyphs = [...WORD].map((c) => font.charToGlyph(c));
  glyphs.forEach((g, i) => {
    const bb = g.getPath(cursor, 0, FONT_SIZE).getBoundingBox();
    minX = Math.min(minX, bb.x1); minY = Math.min(minY, bb.y1);
    maxX = Math.max(maxX, bb.x2); maxY = Math.max(maxY, bb.y2);
    let adv = (g.advanceWidth / font.unitsPerEm) * FONT_SIZE;
    if (i < glyphs.length - 1) {
      adv += (font.getKerningValue(g, glyphs[i + 1]) / font.unitsPerEm) * FONT_SIZE + TRACKING * FONT_SIZE;
    }
    cursor += adv;
  });
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
})();

const svg = (w, h, body, title) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${f(w)}" height="${f(h)}" viewBox="0 0 ${f(w)} ${f(h)}" role="img" aria-label="${title}">
  <title>${title}</title>
  ${body}
</svg>
`;

function wordmarkSvg(color, pad = 8) {
  const w = measure.w + pad * 2;
  const h = measure.h + pad * 2;
  const { d } = wordmarkPath(pad - measure.minX, pad - measure.minY);
  return svg(w, h, `<path d="${d}" fill="${color}"/>`, 'Opero');
}

function symbolSvg(ring, dot, size = 100, bg) {
  const s = size / SYMBOL_SIZE;
  const inner = symbolParts({ ring, dot, x: -SYMBOL_MIN * s, y: -SYMBOL_MIN * s, scale: s });
  const rect = bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : '';
  return svg(size, size, rect + inner, 'Opero symbol');
}

const X_HEIGHT = (font.tables.os2.sxHeight / font.unitsPerEm) * FONT_SIZE;
const SYMBOL_TO_XHEIGHT = 1.42;

/** Horizontal lockup: symbol optically centred on the x-height band. */
function lockupSvg({ ring, dot, text, bg }) {
  const pad = 24;
  const symH = X_HEIGHT * SYMBOL_TO_XHEIGHT;
  const gap = symH * 0.36;
  const s = symH / SYMBOL_SIZE;
  // Baseline position: x-band centre aligns with symbol centre.
  const top = Math.min(measure.minY, -X_HEIGHT / 2 - symH / 2);
  const bottom = Math.max(measure.maxY, -X_HEIGHT / 2 + symH / 2);
  const baseline = pad - top;
  const w = pad * 2 + symH + gap + measure.w;
  const h = pad * 2 + (bottom - top);
  const symY = baseline - X_HEIGHT / 2 - symH / 2;
  const sym = symbolParts({ ring, dot, x: pad - SYMBOL_MIN * s, y: symY - SYMBOL_MIN * s, scale: s });
  const { d } = wordmarkPath(pad + symH + gap - measure.minX, baseline);
  const rect = bg ? `<rect width="${f(w)}" height="${f(h)}" fill="${bg}"/>` : '';
  return svg(w, h, `${rect}${sym}<path d="${d}" fill="${text}"/>`, 'Opero');
}

/** Full-bleed square icon. No rounded corners: the OS applies its own mask. */
function appIconSvg(size = 1024, { bg = palette.cobaltDeep, ring = palette.paper, dot = palette.signal, symbolRatio = 0.56 } = {}) {
  const symPx = size * symbolRatio;
  const s = symPx / SYMBOL_SIZE;
  const off = (size - symPx) / 2;
  const glow = `<defs><radialGradient id="g" cx="30%" cy="22%" r="85%">
      <stop offset="0" stop-color="${palette.cobalt}"/>
      <stop offset="1" stop-color="${bg}"/>
    </radialGradient></defs>`;
  return svg(
    size,
    size,
    `${glow}<rect width="${size}" height="${size}" fill="url(#g)"/>` +
      symbolParts({ ring, dot, x: off - SYMBOL_MIN * s, y: off - SYMBOL_MIN * s, scale: s }),
    'Opero app icon',
  );
}

/** Android adaptive foreground: content kept inside the 66dp-of-108dp safe circle. */
function adaptiveForegroundSvg(size = 1024, ring = palette.paper, dot = palette.signal) {
  // Safe zone diameter = 66/108 of the canvas; keep the symbol at ~ 46% so it never clips.
  const symPx = size * 0.46;
  const s = symPx / SYMBOL_SIZE;
  const off = (size - symPx) / 2;
  return svg(size, size, symbolParts({ ring, dot, x: off - SYMBOL_MIN * s, y: off - SYMBOL_MIN * s, scale: s }), 'Opero adaptive icon foreground');
}

function featureGraphicSvg() {
  // Google Play feature graphic: 1024×500.
  const W = 1024, H = 500;
  const scale = 1.3;
  const xh = X_HEIGHT * scale;
  const symH = xh * SYMBOL_TO_XHEIGHT;
  const s = symH / SYMBOL_SIZE;
  const gap = symH * 0.36;
  const textW = measure.w * scale;
  const groupW = symH + gap + textW;
  const gx = (W - groupW) / 2;
  const baseline = 250;
  const symY = baseline - xh / 2 - symH / 2;
  const word = wordmarkPath(gx + symH + gap - measure.minX * scale, baseline, FONT_SIZE * scale).d;
  const tagline = 'Your business, handled.';
  const tagFont = opentype.parse(
    readFileSync(join(root, 'node_modules/@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf')).buffer.slice(0),
  );
  const tagSize = 34;
  const tagGlyphs = [...tagline].map((c) => tagFont.charToGlyph(c));
  const tagW = tagGlyphs.reduce((a, g) => a + (g.advanceWidth / tagFont.unitsPerEm) * tagSize, 0);
  let tx = (W - tagW) / 2;
  const tag = tagGlyphs
    .map((g) => {
      const d = g.getPath(tx, 372, tagSize).toPathData(2);
      tx += (g.advanceWidth / tagFont.unitsPerEm) * tagSize;
      return d;
    })
    .join(' ');
  return svg(
    W,
    H,
    `<defs><radialGradient id="g" cx="25%" cy="10%" r="95%"><stop offset="0" stop-color="${palette.cobalt}"/><stop offset="1" stop-color="${palette.navy}"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#g)"/>
    ${symbolParts({ ring: palette.paper, dot: palette.signal, x: gx - SYMBOL_MIN * s, y: symY - SYMBOL_MIN * s, scale: s })}
    <path d="${word}" fill="${palette.paper}"/>
    <path d="${tag}" fill="${palette.sky}"/>`,
    'Opero — Your business, handled.',
  );
}

// ---------------------------------------------------------------------------
// Write SVG masters
// ---------------------------------------------------------------------------
const files = {
  'assets/brand/svg/opero-symbol.svg': symbolSvg(palette.cobalt, palette.signal),
  'assets/brand/svg/opero-symbol-on-dark.svg': symbolSvg(palette.paper, palette.signal),
  'assets/brand/svg/opero-symbol-mono-dark.svg': symbolSvg(palette.ink, palette.ink),
  'assets/brand/svg/opero-symbol-mono-light.svg': symbolSvg(palette.paper, palette.paper),
  'assets/brand/svg/opero-wordmark.svg': wordmarkSvg(palette.ink),
  'assets/brand/svg/opero-wordmark-light.svg': wordmarkSvg(palette.paper),
  'assets/brand/svg/opero-lockup.svg': lockupSvg({ ring: palette.cobalt, dot: palette.signal, text: palette.ink }),
  'assets/brand/svg/opero-lockup-on-dark.svg': lockupSvg({ ring: palette.paper, dot: palette.signal, text: palette.paper, bg: palette.night }),
  'assets/brand/svg/opero-lockup-mono-dark.svg': lockupSvg({ ring: palette.ink, dot: palette.ink, text: palette.ink }),
  'assets/brand/svg/opero-lockup-mono-light.svg': lockupSvg({ ring: palette.paper, dot: palette.paper, text: palette.paper }),
  'assets/brand/svg/app-icon-master.svg': appIconSvg(1024),
  'assets/brand/svg/android-adaptive-foreground.svg': adaptiveForegroundSvg(1024),
  'assets/brand/svg/android-adaptive-monochrome.svg': adaptiveForegroundSvg(1024, '#FFFFFF', '#FFFFFF'),
  'assets/brand/svg/android-adaptive-background.svg': svg(1024, 1024, `<rect width="1024" height="1024" fill="${palette.cobaltDeep}"/>`, 'Opero adaptive icon background'),
  'assets/brand/svg/splash-icon.svg': symbolSvg(palette.cobalt, palette.signal, 1024),
  'assets/brand/svg/splash-icon-dark.svg': symbolSvg(palette.paper, palette.signal, 1024),
  'assets/brand/svg/play-feature-graphic.svg': featureGraphicSvg(),
};
for (const [p, content] of Object.entries(files)) writeFileSync(out(p), content);

// ---------------------------------------------------------------------------
// Raster exports
// ---------------------------------------------------------------------------
const png = async (svgPath, pngPath, size, opts = {}) => {
  let img = sharp(Buffer.from(files[svgPath]), { density: 384 });
  img = size ? img.resize(size.w ?? size, size.h ?? size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }) : img;
  if (opts.flatten) img = img.flatten({ background: opts.flatten });
  await img.png({ compressionLevel: 9 }).toFile(out(pngPath));
};

await Promise.all([
  // app.json references
  png('assets/brand/svg/app-icon-master.svg', 'assets/images/icon.png', 1024, { flatten: palette.cobaltDeep }),
  png('assets/brand/svg/android-adaptive-foreground.svg', 'assets/images/android-icon-foreground.png', 1024),
  png('assets/brand/svg/android-adaptive-background.svg', 'assets/images/android-icon-background.png', 1024),
  png('assets/brand/svg/android-adaptive-monochrome.svg', 'assets/images/android-icon-monochrome.png', 1024),
  png('assets/brand/svg/splash-icon.svg', 'assets/images/splash-icon.png', 1024),
  png('assets/brand/svg/splash-icon-dark.svg', 'assets/images/splash-icon-dark.png', 1024),
  png('assets/brand/svg/app-icon-master.svg', 'assets/images/favicon.png', 48, { flatten: palette.cobaltDeep }),
  // Android status-bar notification icon: white silhouette on transparent.
  png('assets/brand/svg/opero-symbol-mono-light.svg', 'assets/images/notification-icon.png', 96),
  // store + previews
  png('assets/brand/svg/app-icon-master.svg', 'assets/brand/png/app-store-icon-1024.png', 1024, { flatten: palette.cobaltDeep }),
  png('assets/brand/svg/app-icon-master.svg', 'assets/brand/png/play-store-icon-512.png', 512, { flatten: palette.cobaltDeep }),
  png('assets/brand/svg/play-feature-graphic.svg', 'assets/brand/png/play-feature-graphic-1024x500.png', { w: 1024, h: 500 }),
  png('assets/brand/svg/opero-lockup.svg', 'assets/brand/png/opero-lockup.png', { w: 1200, h: 400 }),
  png('assets/brand/svg/opero-lockup-on-dark.svg', 'assets/brand/png/opero-lockup-on-dark.png', { w: 1200, h: 400 }),
  png('assets/brand/svg/opero-symbol.svg', 'assets/brand/png/opero-symbol-256.png', 256),
]);

// Small-size legibility check renders (16/29/40 px) for review.
for (const s of [16, 29, 40]) {
  await png('assets/brand/svg/app-icon-master.svg', `assets/brand/png/icon-check-${s}.png`, s, { flatten: palette.cobaltDeep });
}

// The website (scripts/site) serves copies of the logo files and icons.
for (const f of ['opero-lockup.svg', 'opero-lockup-on-dark.svg', 'opero-symbol.svg']) copyFileSync(out(`assets/brand/svg/${f}`), out(`site/assets/img/${f}`));
copyFileSync(out('assets/brand/png/play-store-icon-512.png'), out('site/assets/img/app-icon.png'));
copyFileSync(out('assets/images/favicon.png'), out('site/assets/img/favicon.png'));
copyFileSync(out('assets/brand/png/play-feature-graphic-1024x500.png'), out('site/assets/img/og.png'));

console.log(`Brand assets written (${Object.keys(files).length} SVGs).`);
