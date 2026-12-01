import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { darkColors, lightColors, type ColorRoles } from './colors';
import type { ThemePreference } from '@/features/settings/repo';

export interface Theme {
  dark: boolean;
  colors: ColorRoles;
}

const ThemeCtx = createContext<Theme>({ dark: false, colors: lightColors });

export function ThemeProvider({ preference, children }: { preference: ThemePreference; children: ReactNode }) {
  const system = useColorScheme();
  const dark = preference === 'system' ? system === 'dark' : preference === 'dark';
  const value = useMemo(() => ({ dark, colors: dark ? darkColors : lightColors }), [dark]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);
