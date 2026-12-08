import { brandColors as b } from './palette';

/**
 * Semantic color roles — the "working ledger" palette (premium build guide §3): warm paper,
 * deep ink, one petrol-green action color. Components use roles, never raw hex values.
 * Every text/background pairing is contrast-tested (colors.test.ts).
 */
export interface ColorRoles {
  background: string;
  surface: string;
  surfaceRaised: string;
  surfaceSunken: string;
  /** Decorative rules between rows. */
  border: string;
  /** Essential boundaries (inputs, selected options) — ≥3:1 against surface. */
  borderStrong: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  primary: string;
  onPrimary: string;
  /** Selected rows, info notes, pills. */
  primarySoft: string;
  onPrimarySoft: string;
  /** Deep "next commitment" / balance cards. */
  hero: string;
  onHero: string;
  onHeroMuted: string;
  heroBorder: string;
  /** Second stop of the hero card's diagonal gradient (same text contrast as hero). */
  heroGlow: string;
  accent: string;
  onAccent: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  overlay: string;
  focus: string;
}

export const lightColors: ColorRoles = {
  background: '#F6F5EF',
  surface: '#FFFFFF',
  surfaceRaised: '#FFFFFF',
  surfaceSunken: '#ECEBE3',
  border: '#CFD8D0',
  borderStrong: '#7D8C84',
  text: '#142922',
  textMuted: '#52645B',
  textSubtle: '#52645B',
  primary: '#0D6150',
  onPrimary: '#FFFFFF',
  primarySoft: '#E1F1E8',
  onPrimarySoft: '#0D4A3D',
  hero: '#173D33',
  onHero: '#FFFFFF',
  onHeroMuted: '#C5DDD2',
  heroBorder: '#173D33',
  heroGlow: '#1F5A49',
  accent: b.signal,
  onAccent: b.ink,
  success: '#1E6B4F',
  successSoft: '#E1F1E8',
  warning: '#815110',
  warningSoft: '#F8EDD8',
  danger: '#9E3438',
  dangerSoft: '#F8E5E3',
  info: '#2F5B86',
  infoSoft: '#E5EDF6',
  overlay: 'rgba(16, 27, 25, 0.45)',
  focus: '#0D6150',
};

export const darkColors: ColorRoles = {
  background: '#101B19',
  surface: '#182823',
  surfaceRaised: '#1E302A',
  surfaceSunken: '#0B1412',
  border: '#3B5146',
  borderStrong: '#6C8478',
  text: '#F0F5EF',
  textMuted: '#B4C5BA',
  textSubtle: '#B4C5BA',
  primary: '#9EDFC4',
  onPrimary: '#10271D',
  primarySoft: '#203B31',
  onPrimarySoft: '#CBEBDD',
  hero: '#1D3A31',
  onHero: '#F0F5EF',
  onHeroMuted: '#B4C5BA',
  heroBorder: '#3B5146',
  heroGlow: '#285446',
  accent: b.signal,
  onAccent: b.night,
  success: '#9EDFC4',
  successSoft: '#203B31',
  warning: '#F5CC86',
  warningSoft: '#3A2E17',
  danger: '#FFB4AE',
  dangerSoft: '#3E2120',
  info: '#A9C8EC',
  infoSoft: '#1B2B3C',
  overlay: 'rgba(0, 0, 0, 0.6)',
  focus: '#9EDFC4',
};
