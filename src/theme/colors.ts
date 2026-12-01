import { brandColors as b } from './palette';

/**
 * Semantic color roles. Components use roles, never raw hex values, so light and dark
 * themes stay consistent. Every text/background pairing is contrast-tested (colors.test.ts).
 */
export interface ColorRoles {
  background: string;
  surface: string;
  surfaceRaised: string;
  surfaceSunken: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  onPrimarySoft: string;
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
  background: b.paper,
  surface: '#FFFFFF',
  surfaceRaised: '#FFFFFF',
  surfaceSunken: '#EFECE4',
  border: '#E3DFD5',
  borderStrong: '#C9C3B5',
  text: b.ink,
  textMuted: '#5A6762',
  textSubtle: '#636F6A',
  primary: b.spruce,
  onPrimary: '#FFFFFF',
  primarySoft: '#E1EEE9',
  onPrimarySoft: '#164A3D',
  accent: b.signal,
  onAccent: b.ink,
  success: '#2B7A57',
  successSoft: '#E2F2EA',
  warning: '#94600F',
  warningSoft: '#FBEFD9',
  danger: '#B0432B',
  dangerSoft: '#F9E5DF',
  info: '#33608F',
  infoSoft: '#E3ECF6',
  overlay: 'rgba(12, 19, 17, 0.45)',
  focus: b.signal,
};

export const darkColors: ColorRoles = {
  background: b.night,
  surface: '#141D1A',
  surfaceRaised: '#1A2521',
  surfaceSunken: '#09100E',
  border: '#24302C',
  borderStrong: '#34423D',
  text: '#EDF1EF',
  textMuted: '#A3AFAA',
  textSubtle: '#8D9A95',
  primary: b.mint,
  onPrimary: b.night,
  primarySoft: '#173A31',
  onPrimarySoft: '#BFE6D7',
  accent: b.signal,
  onAccent: b.night,
  success: '#7FD3A8',
  successSoft: '#163428',
  warning: '#E7B45C',
  warningSoft: '#3A2C12',
  danger: '#F09079',
  dangerSoft: '#3D1F18',
  info: '#8DB5E2',
  infoSoft: '#172A3D',
  overlay: 'rgba(0, 0, 0, 0.6)',
  focus: b.signal,
};
