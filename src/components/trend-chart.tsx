import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { Text } from '@/components/text';
import type { Bucket } from '@/features/reports/dashboard';
import { formatLocalDate } from '@/lib/dates';
import { currencyDigits, formatCode } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';
import { space } from '@/theme/tokens';

const H = 150;
const AXIS_W = 40;

/** Compact axis label from minor units ("1.2K"); display only, never used for maths. */
function compact(minor: number, currency: string, locale: string): string {
  const major = minor / 10 ** currencyDigits(currency);
  try {
    return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(major);
  } catch {
    return String(Math.round(major));
  }
}

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

export function bucketLabel(b: Bucket, step: 'day' | 'week' | 'month', locale: string): string {
  if (step === 'month') return formatLocalDate(b.from, locale, { month: 'short', year: 'numeric' });
  if (step === 'week') return `${formatLocalDate(b.from, locale, { day: 'numeric', month: 'short' })} – ${formatLocalDate(b.to, locale, { day: 'numeric', month: 'short' })}`;
  return formatLocalDate(b.from, locale, { day: 'numeric', month: 'short' });
}

/** One series (invoiced per day / week / month). Tap a bar or point to read it. */
export function TrendChart({ buckets, step, currency, locale, mode }: { buckets: Bucket[]; step: 'day' | 'week' | 'month'; currency: string; locale: string; mode: 'bar' | 'line' }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...buckets.map((b) => b.amount)));
  const plotW = Math.max(width - AXIS_W, 1);
  const slot = buckets.length ? plotW / buckets.length : plotW;
  const y = (v: number) => H - (v / max) * (H - 8);
  const sel = picked !== null ? buckets[picked] : null;
  const empty = buckets.every((b) => b.amount === 0);

  const barW = Math.max(2, Math.min(18, slot - 2));
  const points = buckets.map((b, i) => [AXIS_W + slot * i + slot / 2, y(b.amount)] as const);
  const path = points.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');

  return (
    <View style={{ gap: space.sm }}>
      <Text variant="caption" color="textMuted" accessibilityLiveRegion="polite">
        {sel ? `${bucketLabel(sel, step, locale)} · ${formatCode(sel.amount, currency, locale)} · ${sel.count} invoice${sel.count === 1 ? '' : 's'}` : empty ? 'No invoices in this period' : mode === 'bar' ? 'Tap a bar to see its amount' : 'Tap the chart to read a point'}
      </Text>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: H + 18 }}>
        {width > 0 ? (
          <Svg width={width} height={H + 2}>
            {[0, 0.5, 1].map((f) => (
              <Line key={f} x1={AXIS_W} x2={width} y1={y(max * f)} y2={y(max * f)} stroke={colors.border} strokeWidth={1} />
            ))}
            {mode === 'bar'
              ? buckets.map((b, i) => {
                  const h = H - y(b.amount);
                  if (h <= 0) return null;
                  const x = AXIS_W + slot * i + (slot - barW) / 2;
                  const r = Math.min(4, barW / 2, h);
                  // Rounded top, square base on the baseline.
                  const d = `M${x},${H} V${H - h + r} Q${x},${H - h} ${x + r},${H - h} H${x + barW - r} Q${x + barW},${H - h} ${x + barW},${H - h + r} V${H} Z`;
                  return <Path key={b.from} d={d} fill={colors.primary} opacity={picked === null || picked === i ? 1 : 0.45} />;
                })
              : (
                <>
                  <Path d={path} stroke={colors.primary} strokeWidth={2} fill="none" strokeLinejoin="round" />
                  {picked !== null && points[picked] ? <Circle cx={points[picked][0]} cy={points[picked][1]} r={5} fill={colors.primary} stroke={colors.surface} strokeWidth={2} /> : null}
                </>
              )}
            {/* Hit targets wider than the marks. */}
            {buckets.map((b, i) => (
              <Rect key={`hit-${b.from}`} x={AXIS_W + slot * i} y={0} width={slot} height={H} fill="transparent" onPress={() => setPicked(picked === i ? null : i)} />
            ))}
          </Svg>
        ) : null}
        <View style={{ position: 'absolute', left: 0, top: 0, height: H, justifyContent: 'space-between' }} pointerEvents="none">
          <Text variant="caption" color="textMuted">{compact(max, currency, locale)}</Text>
          <Text variant="caption" color="textMuted">{compact(max / 2, currency, locale)}</Text>
          <Text variant="caption" color="textMuted">0</Text>
        </View>
        {buckets.length ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginLeft: AXIS_W }} pointerEvents="none">
            <Text variant="caption" color="textMuted">{bucketLabel(buckets[0]!, step, locale).split(' – ')[0]}</Text>
            <Text variant="caption" color="textMuted">{bucketLabel(buckets[buckets.length - 1]!, step, locale).split(' – ')[0]}</Text>
          </View>
        ) : null}
      </View>
      {/* Screen readers get every bucket as a list. */}
      <Pressable accessible accessibilityLabel={buckets.filter((b) => b.amount).map((b) => `${bucketLabel(b, step, locale)}: ${formatCode(b.amount, currency, locale)}`).join('. ') || 'No invoices in this period'} style={{ height: 1, opacity: 0 }} />
    </View>
  );
}
