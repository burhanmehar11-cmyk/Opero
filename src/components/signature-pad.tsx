import { useEffect, useState } from 'react';
import { PanResponder, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { pointsToPath, type SignatureStrokes } from '@/features/signatures/art';
import { DOCUMENT_INK } from '@/theme/document-colors';
import { useTheme } from '@/theme/theme-provider';
import { radius } from '@/theme/tokens';

import { Text } from './text';

/**
 * Finger signature pad. Strokes are kept as SVG paths in the pad's own size, so they print
 * sharp on the PDF. Ink is always dark on a white pad (it's printed on white paper).
 */
export function SignaturePad({ onChange, height = 220, hint = 'Sign here' }: { onChange: (s: SignatureStrokes | null) => void; height?: number; hint?: string }) {
  const { colors } = useTheme();
  const [paths, setPaths] = useState<string[]>([]);
  const [live, setLive] = useState('');
  // Stroke state lives outside React state: no re-render per point, only per path.
  const [rec] = useState(() => new StrokeRecorder(height, onChange, setLive, setPaths));
  useEffect(() => rec.setOnChange(onChange), [rec, onChange]);
  const clear = () => rec.clear();
  const onLayout = (e: LayoutChangeEvent) => rec.setSize(e.nativeEvent.layout.width, e.nativeEvent.layout.height);
  const ink = DOCUMENT_INK.text;

  return (
    <View>
      <View
        onLayout={onLayout}
        style={[styles.pad, { height, borderColor: colors.border }]}
        accessibilityLabel="Signature pad. Draw with your finger."
        {...rec.responder.panHandlers}
      >
        <Svg width="100%" height="100%">
          {paths.map((d, i) => <Path key={i} d={d} stroke={ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
          {live ? <Path d={live} stroke={ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
        </Svg>
        {!paths.length && !live ? (
          <View pointerEvents="none" style={styles.hint}>
            <Text variant="callout" style={{ color: DOCUMENT_INK.muted }}>{hint}</Text>
          </View>
        ) : null}
        <View pointerEvents="none" style={[styles.line, { borderColor: DOCUMENT_INK.rule }]} />
      </View>
      {paths.length ? (
        <Text variant="subheading" color="primary" onPress={clear} accessibilityRole="button" style={styles.clear}>Clear</Text>
      ) : null}
    </View>
  );
}

class StrokeRecorder {
  private points: { x: number; y: number }[] = [];
  private done: string[] = [];
  private w = 0;
  readonly responder;

  constructor(
    private h: number,
    private onChange: (s: SignatureStrokes | null) => void,
    private setLive: (d: string) => void,
    private setPaths: (p: string[]) => void,
  ) {
    this.responder = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        this.points = [{ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY }];
        this.setLive(pointsToPath(this.points));
      },
      onPanResponderMove: (e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        const last = this.points[this.points.length - 1];
        if (last && Math.abs(last.x - x) + Math.abs(last.y - y) < 1.5) return;
        this.points.push({ x, y });
        this.setLive(pointsToPath(this.points));
      },
      onPanResponderRelease: () => {
        const d = pointsToPath(this.points);
        this.points = [];
        this.setLive('');
        if (!d) return;
        this.done = [...this.done, d];
        this.setPaths(this.done);
        this.onChange({ w: this.w || 300, h: this.h, paths: this.done });
      },
    });
  }

  setOnChange(fn: (s: SignatureStrokes | null) => void) {
    this.onChange = fn;
  }

  setSize(w: number, h: number) {
    this.w = Math.round(w);
    this.h = Math.round(h);
  }

  clear() {
    this.done = [];
    this.setPaths([]);
    this.onChange(null);
  }
}

/** Read-only drawing of saved strokes, scaled to fit. */
export function SignatureArt({ strokes, height = 48 }: { strokes: SignatureStrokes; height?: number }) {
  return (
    <Svg width={(strokes.w / strokes.h) * height} height={height} viewBox={`0 0 ${strokes.w} ${strokes.h}`}>
      {strokes.paths.map((d, i) => <Path key={i} d={d} stroke={DOCUMENT_INK.text} strokeWidth={Math.max(2, strokes.h / 60)} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
    </Svg>
  );
}

const styles = StyleSheet.create({
  pad: { backgroundColor: DOCUMENT_INK.paper, borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  hint: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  line: { position: 'absolute', left: 24, right: 24, bottom: 44, borderBottomWidth: 1, borderStyle: 'dashed' },
  clear: { alignSelf: 'flex-end', paddingVertical: 8 },
});
