import brand from '../../assets/brand/palette.json';

/** Brand colors (source of truth: assets/brand/palette.json). */
export const brandColors = {
  spruce: brand.spruce,
  spruceDeep: brand.spruceDeep,
  spruceInk: brand.spruceInk,
  mint: brand.mint,
  signal: brand.signal,
  ink: brand.ink,
  paper: brand.paper,
  night: brand.night,
} as const;
