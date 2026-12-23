import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { brandColors } from '@/theme/palette';
import { useTheme } from '@/theme/theme-provider';

import { useReduceMotion } from './motion';

/**
 * A closed wave shape two screens wide whose curve repeats every `width` points, so sliding it
 * left by `width` loops seamlessly. The area under the curve is filled.
 */
export function wavePath(width: number, height: number, amplitude: number, baseline: number, phase = 0): string {
  const steps = 48;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * width * 2;
    const y = baseline + amplitude * Math.sin(((x / width) * 2 + phase) * Math.PI);
    pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return `M 0 ${height} L ${pts.join(' L ')} L ${(width * 2).toFixed(1)} ${height} Z`;
}

type Morph = Animated.AnimatedInterpolation<number>;

interface Layer {
  color: string;
  opacity: number;
  amplitude: number;
  baseline: number;
  phase: number;
  /** Milliseconds for one full loop; smaller is faster. */
  period: number;
}

function WaveLayer({ width, height, layer, morph }: { width: number; height: number; layer: Layer; morph: Morph }) {
  const reduce = useReduceMotion();
  const x = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (reduce) {
      x.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.timing(x, { toValue: 1, duration: layer.period, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [reduce, layer.period, x]);
  const d = useMemo(() => wavePath(width, height, layer.amplitude, layer.baseline, layer.phase), [width, height, layer]);
  const translateX = x.interpolate({ inputRange: [0, 1], outputRange: [0, -width] });
  // The waves grow and settle as the page changes ("morph"), anchored to the bottom edge.
  const scaleY = morph.interpolate({ inputRange: [0, 1, 2], outputRange: [1, 1.45, 0.85] });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { width: width * 2, transform: [{ translateY: height / 2 }, { scaleY }, { translateY: -height / 2 }, { translateX }] }]}>
      <Svg width={width * 2} height={height}>
        <Path d={d} fill={layer.color} fillOpacity={layer.opacity} />
      </Svg>
    </Animated.View>
  );
}

/**
 * Brand header with flowing layered waves along its bottom edge (welcome flow). The last wave is
 * the page background, so the header melts into the canvas below it. `morph` (0, 1 or 2,
 * animated) reshapes the waves between pages.
 */
export function WaveHeader({ width, height, morph, children, style }: { width: number; height: number; morph: Morph; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const waveH = Math.round(height * 0.34);
  const layers: Layer[] = [
    { color: brandColors.sky, opacity: 0.35, amplitude: 14, baseline: waveH * 0.38, phase: 0.2, period: 9000 },
    { color: brandColors.sky, opacity: 0.22, amplitude: 18, baseline: waveH * 0.5, phase: 1.1, period: 6500 },
    { color: colors.background, opacity: 1, amplitude: 12, baseline: waveH * 0.72, phase: 0.6, period: 11000 },
  ];
  return (
    <View style={[{ width, height, overflow: 'hidden' }, style]}>
      <LinearGradient colors={[brandColors.cobalt, brandColors.cobaltDeep]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={StyleSheet.absoluteFill}>{children}</View>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: waveH, overflow: 'hidden' }}>
        {layers.map((l, i) => (
          <WaveLayer key={i} width={width} height={waveH} layer={l} morph={morph} />
        ))}
      </View>
    </View>
  );
}
