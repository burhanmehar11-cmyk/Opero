import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { brandColors } from '@/theme/palette';
import { useTheme } from '@/theme/theme-provider';
import { fonts, space } from '@/theme/tokens';

import { Text } from './text';

/** Geometry mirrors scripts/brand/build-brand.mjs (100-unit grid, ring r=30, stroke 14). */
function ringPath() {
  const r = 30;
  const toXY = (deg: number) => [50 + r * Math.cos((deg * Math.PI) / 180), 50 + r * Math.sin((deg * Math.PI) / 180)] as const;
  const [sx, sy] = toXY(-45 + 38);
  const [ex, ey] = toXY(-45 - 38 + 360);
  return `M ${sx.toFixed(3)} ${sy.toFixed(3)} A 30 30 0 1 1 ${ex.toFixed(3)} ${ey.toFixed(3)}`;
}
const RING_PATH = ringPath();
const DOT = { cx: 50 + 30 * Math.cos((-45 * Math.PI) / 180), cy: 50 + 30 * Math.sin((-45 * Math.PI) / 180) };

export function LogoSymbol({ size = 40, ring, dot }: { size?: number; ring?: string; dot?: string }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="13 13 74 74" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={RING_PATH} fill="none" stroke={ring ?? colors.primary} strokeWidth={14} strokeLinecap="round" />
      <Circle cx={DOT.cx} cy={DOT.cy} r={7.5} fill={dot ?? brandColors.signal} />
    </Svg>
  );
}

export function Logo({ size = 28, symbol = true }: { size?: number; symbol?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }} accessible accessibilityRole="image" accessibilityLabel="Opero">
      {symbol ? <LogoSymbol size={size} /> : null}
      <Wordmark size={size * 1.05} />
    </View>
  );
}

/** The lowercase serif wordmark (Fraunces SemiBold). */
export function Wordmark({ size = 28, color }: { size?: number; color?: 'text' | 'textMuted' }) {
  return (
    <Text color={color ?? 'text'} maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.brand, fontSize: size, lineHeight: size * 1.25, letterSpacing: -0.3 }}>
      opero
    </Text>
  );
}
