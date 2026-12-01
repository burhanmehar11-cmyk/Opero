import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import type { ColorRoles } from '@/theme/colors';
import { useTheme } from '@/theme/theme-provider';
import { type, type TypeVariant } from '@/theme/tokens';

/** Cap Dynamic Type growth per role so layouts stay usable at the largest sizes. */
const MAX_SCALE: Partial<Record<TypeVariant, number>> = { hero: 1.4, title: 1.5, amount: 1.4, overline: 1.6, caption: 1.8 };

export interface TextProps extends RNTextProps {
  variant?: TypeVariant;
  color?: keyof ColorRoles;
  align?: 'left' | 'center' | 'right';
  tabular?: boolean;
}

export function Text({ variant = 'body', color = 'text', align, tabular, style, ...rest }: TextProps) {
  const { colors } = useTheme();
  return (
    <RNText
      maxFontSizeMultiplier={MAX_SCALE[variant] ?? 2}
      {...rest}
      style={[
        type[variant],
        { color: colors[color] },
        align && { textAlign: align },
        tabular && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  );
}
