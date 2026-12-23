import { brandColors } from './palette';

/**
 * Accent colours for document templates (D-047). Each keeps white text readable on top of it
 * (large-text contrast ≥ 3:1), because templates put the title and table header on the accent.
 */
export const DOCUMENT_ACCENTS = [
  { id: 'cobalt', name: 'Cobalt', hex: brandColors.cobalt },
  { id: 'navy', name: 'Navy', hex: brandColors.navy },
  { id: 'teal', name: 'Teal', hex: '#0F766E' },
  { id: 'emerald', name: 'Emerald', hex: '#15803D' },
  { id: 'crimson', name: 'Crimson', hex: '#B91C1C' },
  { id: 'coral', name: 'Coral', hex: '#C2410C' },
  { id: 'amber', name: 'Amber', hex: '#B45309' },
  { id: 'plum', name: 'Plum', hex: '#7E22CE' },
  { id: 'rose', name: 'Rose', hex: '#BE185D' },
  { id: 'slate', name: 'Slate', hex: '#334155' },
  { id: 'black', name: 'Black', hex: '#111827' },
] as const;

/** Second colours used by two-tone templates. */
export const DOCUMENT_SECONDS = { gold: '#F2B33D', sky: brandColors.sky, signal: brandColors.signal, mint: '#5EEAD4', blush: '#FBCFE8' } as const;

/** Neutral ink for printed documents (same in every theme: paper is always white). */
export const DOCUMENT_INK = { text: '#14201C', muted: '#5A6762', rule: '#E3DFD5', paper: '#FFFFFF', paidBg: '#E1EEE9', paidText: '#164A3D', stamp: '#15803D', draft: 'rgba(176, 67, 43, 0.08)' } as const;

const HEX = /^#[0-9a-fA-F]{6}$/;
export const isHexColor = (s: string | null | undefined): s is string => !!s && HEX.test(s);

/** Mixes a hex colour with white: amount 0 = colour, 1 = white. Used for soft tints. */
export function tint(hex: string, amount: number): string {
  if (!isHexColor(hex)) return hex;
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1).toUpperCase()}`;
}
