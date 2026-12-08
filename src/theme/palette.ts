import brand from '../../assets/brand/palette.json';

/** Brand colors (source of truth: assets/brand/palette.json). */
export const brandColors = {
  cobalt: brand.cobalt,
  cobaltDeep: brand.cobaltDeep,
  navy: brand.navy,
  sky: brand.sky,
  signal: brand.signal,
  ink: brand.ink,
  paper: brand.paper,
  night: brand.night,
} as const;

/** Machine-readable codes (QR) stay pure black on white in every theme. */
export const scanColors = { dark: '#000000', light: '#FFFFFF' } as const;
