/**
 * Logos of the apps Opero hands a document to (WhatsApp, Gmail, Outlook, Telegram, Slack, SMS),
 * as inline SVG tiles for the website. The outlines are the same glyphs the app shows
 * (src/components/brand-logo.tsx): Font Awesome Free brand icons (CC BY 4.0,
 * https://fontawesome.com/license/free) and Material Design Icons (Apache 2.0). Extracted from
 * the icon fonts in @expo/vector-icons into app-logos.json. The marks belong to their owners;
 * they only identify where the PDF goes. Opero isn't affiliated with these apps.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const paths = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'app-logos.json'), 'utf8'));

// tile: background of the app tile; ink: colour of the mark; pad: inner padding (share of size).
const STYLE = {
  whatsapp: { name: 'WhatsApp', tile: '#25D366', ink: '#FFFFFF', pad: 0.2 },
  whatsappBusiness: { name: 'WhatsApp Business', glyph: 'whatsapp', tile: '#128C7E', ink: '#FFFFFF', pad: 0.2, badge: 'B' },
  gmail: { name: 'Gmail', tile: '#FFFFFF', ink: '#EA4335', pad: 0.18, border: true },
  outlook: { name: 'Outlook', tile: '#0F6CBD', ink: '#FFFFFF', pad: 0.2 },
  telegram: { name: 'Telegram', tile: '#FFFFFF', ink: '#26A5E4', pad: 0.08, border: true },
  slack: { name: 'Slack', tile: '#FFFFFF', ink: '#4A154B', pad: 0.2, border: true },
  sms: { name: 'Messages', glyph: 'message-text', tile: '#34C759', ink: '#FFFFFF', pad: 0.22 },
};

/** One app tile as inline SVG. Decorative: the app's name is always written next to it. */
export function appLogo(key, size = 34) {
  const s = STYLE[key];
  if (!s) throw new Error(`Unknown app logo ${key}`);
  const g = paths[s.glyph ?? key];
  const r = size * 0.26;
  const inner = size * (1 - 2 * s.pad);
  const scale = inner / g.size;
  const off = size * s.pad;
  const badge = s.badge
    ? `<circle cx="${size * 0.78}" cy="${size * 0.78}" r="${size * 0.2}" fill="#FFFFFF" stroke="${s.tile}" stroke-width="${size * 0.05}"/><text x="${size * 0.78}" y="${size * 0.78}" dy="0.35em" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="${size * 0.24}" fill="${s.tile}">${s.badge}</text>`
    : '';
  return `<svg class="app-logo" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true" focusable="false"><rect x="0.5" y="0.5" width="${size - 1}" height="${size - 1}" rx="${r}" fill="${s.tile}"${s.border ? ' stroke="#DCE2EC"' : ''}/><path transform="translate(${off.toFixed(2)} ${off.toFixed(2)}) scale(${scale.toFixed(4)})" fill="${s.ink}" d="${g.d}"/>${badge}</svg>`;
}

/** Two logos overlapping (e.g. Gmail + Outlook for the Email row). */
export function appLogoPair(a, b, size = 34) {
  return `<span class="app-logo-pair">${appLogo(a, size)}${appLogo(b, size)}</span>`;
}
