import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

import { qrMatrix } from '@/lib/qr';
import { scanColors } from '@/theme/palette';

/** Black-on-white in both themes so phone cameras can always read it. */
export function QrCode({ value, size = 168 }: { value: string; size?: number }) {
  const m = useMemo(() => qrMatrix(value), [value]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${m.viewBox} ${m.viewBox}`} accessibilityLabel="QR code for the payment link">
      <Rect width={m.viewBox} height={m.viewBox} fill={scanColors.light} />
      <Path d={m.path} fill={scanColors.dark} />
    </Svg>
  );
}
