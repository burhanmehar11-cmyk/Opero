import { brandColors as b } from './palette';

/**
 * Semantic color roles — "Opero Blue" (v0.3, D-042): clean white surfaces on a cool paper
 * canvas, deep navy ink, one cobalt action colour and an orange signal reserved for Pro and
 * highlights. Components use roles, never raw hex values.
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
  /** Top stop of the primary button's gradient (same text contrast as primary). */
  primaryHighlight: string;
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
  accentHighlight: string;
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
  background: '#F5F7FB',
  surface: '#FFFFFF',
  surfaceRaised: '#FFFFFF',
  surfaceSunken: '#EDF1F7',
  border: '#E2E7F0',
  borderStrong: '#8490A5',
  text: '#0B1630',
  textMuted: '#55627A',
  textSubtle: '#55627A',
  primary: b.cobalt,
  primaryHighlight: '#2F5BE6',
  onPrimary: '#FFFFFF',
  primarySoft: '#E8EEFF',
  onPrimarySoft: '#173BA8',
  hero: b.navy,
  onHero: '#FFFFFF',
  onHeroMuted: '#C3CFF0',
  heroBorder: b.navy,
  heroGlow: '#1E3F9E',
  accent: b.signal,
  accentHighlight: '#FF9447',
  onAccent: '#1A0E00',
  success: '#0E7A4B',
  successSoft: '#E4F6EC',
  warning: '#8A5200',
  warningSoft: '#FFF1DB',
  danger: '#C02639',
  dangerSoft: '#FDECEE',
  info: '#1D5FA8',
  infoSoft: '#E7F0FB',
  overlay: 'rgba(11, 22, 48, 0.45)',
  focus: b.cobalt,
};

export const darkColors: ColorRoles = {
  background: '#080D1A',
  surface: '#10182B',
  surfaceRaised: '#152038',
  surfaceSunken: '#060A14',
  border: '#243049',
  borderStrong: '#66748F',
  text: '#EEF2FB',
  textMuted: '#A8B3C9',
  textSubtle: '#A8B3C9',
  primary: b.sky,
  primaryHighlight: '#A6C0FF',
  onPrimary: '#0A1A47',
  primarySoft: '#16285A',
  onPrimarySoft: '#D2DEFF',
  hero: '#10204A',
  onHero: '#EEF2FB',
  onHeroMuted: '#B6C3E6',
  heroBorder: '#243049',
  heroGlow: '#1A3580',
  accent: '#FF8A33',
  accentHighlight: '#FFA25C',
  onAccent: '#1A0E00',
  success: '#7FD9AE',
  successSoft: '#0F2E22',
  warning: '#F5C67A',
  warningSoft: '#33260F',
  danger: '#FF9EA8',
  dangerSoft: '#3A1820',
  info: '#9CC3F5',
  infoSoft: '#14243D',
  overlay: 'rgba(0, 0, 0, 0.6)',
  focus: b.sky,
};
