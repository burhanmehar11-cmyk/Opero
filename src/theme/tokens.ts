import { Platform } from 'react-native';

/** 4-pt spacing scale. */
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;

/** Minimum touch target (Apple HIG 44pt, Material 48dp → use 48). */
export const touchTarget = 48;

export const fonts = {
  display: 'Fraunces_600SemiBold',
  displayRegular: 'Fraunces_400Regular',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

/**
 * Type scale. Sizes are base sizes; system font scaling (Dynamic Type / font size) is
 * respected and capped per role via maxFontSizeMultiplier in <Text>.
 */
export const type = {
  hero: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, letterSpacing: -0.4 },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, letterSpacing: -0.2 },
  heading: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24, letterSpacing: -0.1 },
  subheading: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 23 },
  callout: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
  overline: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 1.1, textTransform: 'uppercase' as const },
  amount: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, letterSpacing: -0.3 },
  mono: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, fontVariant: ['tabular-nums' as const] },
} as const;

export type TypeVariant = keyof typeof type;

export const motion = {
  /** Durations in ms. Respect reduced motion: use `instant` when the OS asks for it. */
  instant: 0,
  fast: 140,
  base: 220,
  slow: 360,
} as const;

export const shadow = (dark: boolean) =>
  Platform.select({
    ios: {
      shadowColor: '#0C1311',
      shadowOpacity: dark ? 0 : 0.06,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
    },
    default: { elevation: dark ? 0 : 1 },
  });
