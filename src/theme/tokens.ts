import { Platform } from 'react-native';

/** 4-unit grid; page gutter is 20. */
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;
export const gutter = 20;

/** Controls 12, cards/sheets 16. */
export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 } as const;

/** Minimum touch target (iOS 44 pt, Android 48 dp → 48). */
export const touchTarget = 48;

export const fonts = {
  regular: 'InstrumentSans_400Regular',
  medium: 'InstrumentSans_500Medium',
  semibold: 'InstrumentSans_600SemiBold',
  bold: 'InstrumentSans_700Bold',
  serif: 'InstrumentSerif_400Regular',
  /** Wordmark only. */
  brand: 'Fraunces_600SemiBold',
} as const;

/**
 * Type scale (guide §3): 34/40 screen heading, 26/32 financial total, 17/24 fields and body,
 * 15/20 metadata, 13/18 short labels. Native font scaling is respected (capped per role).
 */
export const type = {
  hero: { fontFamily: fonts.bold, fontSize: 34, lineHeight: 40, letterSpacing: -0.4 },
  title: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.2 },
  heading: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 26, letterSpacing: -0.1 },
  subheading: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 24 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 24 },
  callout: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  overline: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16, letterSpacing: 0.8, textTransform: 'uppercase' as const },
  amount: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.2, fontVariant: ['tabular-nums' as const] },
  display: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 38 },
  mono: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20, fontVariant: ['tabular-nums' as const] },
} as const;

export type TypeVariant = keyof typeof type;

/** Durations in ms. Reduced motion → instant. */
export const motion = { instant: 0, fast: 160, base: 200, slow: 320 } as const;

/** The ledger look uses rules, not shadows; a faint lift only for floating sheets. */
export const shadow = (dark: boolean) =>
  Platform.select({
    ios: { shadowColor: '#101B19', shadowOpacity: dark ? 0 : 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
    default: { elevation: 0 },
  });
