import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { LogoSymbol } from '@/components/logo';
import { useReduceMotion } from '@/components/motion';
import { Text } from '@/components/text';
import { WaveHeader } from '@/components/wave-header';
import { WELCOME_PAGES, WelcomeIllustration } from '@/features/onboarding/welcome-illustrations';
import { createDemoWorkspace } from '@/features/workspace/demo';
import { useAction } from '@/hooks/use-action';
import { deviceTimeZone } from '@/lib/dates';
import { deviceCurrency, deviceLocale } from '@/lib/locale';
import { useDb } from '@/providers/database-provider';
import { brandColors } from '@/theme/palette';
import { useTheme } from '@/theme/theme-provider';
import { fonts, gutter, space } from '@/theme/tokens';


/**
 * Welcome (D-047): a short brand intro (the blue screen settles into the wave header), then three
 * swipeable pages whose waves reshape as you move between them.
 */
export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const db = useDb();
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const headerH = Math.round(Math.min(height * 0.36, 340));

  const [scrollX] = useState(() => new Animated.Value(0));
  const morph = scrollX.interpolate({ inputRange: [0, width, width * 2], outputRange: [0, 1, 2], extrapolate: 'clamp' });
  const pager = useRef<{ scrollTo: (o: { x: number; animated: boolean }) => void } | null>(null);
  const [page, setPage] = useState(0);
  // Track the visible page from the scroll position (works for swipes, buttons and every platform).
  useEffect(() => {
    const id = scrollX.addListener(({ value }) => setPage(Math.round(value / Math.max(width, 1))));
    return () => scrollX.removeListener(id);
  }, [scrollX, width]);

  // Intro: full-screen brand colour with the symbol, which lifts away to reveal the header.
  const [intro] = useState(() => new Animated.Value(0));
  const [symbol] = useState(() => new Animated.Value(0));
  const [introDone, setIntroDone] = useState(false);
  useEffect(() => {
    if (reduce) return;
    const anim = Animated.sequence([
      Animated.spring(symbol, { toValue: 1, useNativeDriver: true, speed: 9, bounciness: 9 }),
      Animated.delay(220),
      Animated.timing(intro, { toValue: 1, duration: 620, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
    ]);
    anim.start(() => setIntroDone(true));
    return () => anim.stop();
  }, [reduce, intro, symbol]);

  const [explore, exploring] = useAction(async () => {
    await createDemoWorkspace(db, { currency: deviceCurrency(), locale: deviceLocale(), timezone: deviceTimeZone() });
    router.replace('/(tabs)');
  });

  const last = page === WELCOME_PAGES.length - 1;
  const next = () => (last ? router.push('/onboarding/setup') : pager.current?.scrollTo({ x: (page + 1) * width, animated: true }));

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <WaveHeader width={width} height={headerH} morph={morph}>
        <View style={{ paddingTop: insets.top + space.lg, paddingHorizontal: gutter }}>
          <View style={styles.brandRow}>
            <LogoSymbol size={26} ring={brandColors.paper} />
            <Text style={styles.wordmark}>opero</Text>
          </View>
          <View style={styles.titles}>
            {WELCOME_PAGES.map((p, i) => {
              const opacity = scrollX.interpolate({ inputRange: [(i - 1) * width, i * width, (i + 1) * width], outputRange: [0, 1, 0], extrapolate: 'clamp' });
              const translateX = scrollX.interpolate({ inputRange: [(i - 1) * width, i * width, (i + 1) * width], outputRange: [40, 0, -40], extrapolate: 'clamp' });
              return (
                <Animated.View key={p.key} style={[StyleSheet.absoluteFill, { opacity, transform: [{ translateX }] }]} accessibilityElementsHidden={i !== page} importantForAccessibility={i === page ? 'auto' : 'no-hide-descendants'}>
                  <Text accessibilityRole="header" style={styles.title} maxFontSizeMultiplier={1.3}>
                    {p.title}
                  </Text>
                </Animated.View>
              );
            })}
          </View>
        </View>
      </WaveHeader>

      <Animated.ScrollView
        ref={(r: unknown) => {
          pager.current = r as typeof pager.current;
        }}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={styles.flex}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true })}
        scrollEventThrottle={16}
      >
        {WELCOME_PAGES.map((p, i) => (
          <View key={p.key} style={[styles.page, { width }]} accessibilityElementsHidden={i !== page} importantForAccessibility={i === page ? 'auto' : 'no-hide-descendants'}>
            <WelcomeIllustration kind={p.key} />
            <Text variant="body" color="textMuted" align="center" style={styles.body}>
              {p.body}
            </Text>
          </View>
        ))}
      </Animated.ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
        <View style={styles.dots} accessibilityLabel={`Page ${page + 1} of ${WELCOME_PAGES.length}`}>
          {WELCOME_PAGES.map((p, i) => {
            const w = scrollX.interpolate({ inputRange: [(i - 1) * width, i * width, (i + 1) * width], outputRange: [1, 3, 1], extrapolate: 'clamp' });
            const o = scrollX.interpolate({ inputRange: [(i - 1) * width, i * width, (i + 1) * width], outputRange: [0.3, 1, 0.3], extrapolate: 'clamp' });
            return <Animated.View key={p.key} style={[styles.dot, { backgroundColor: colors.primary, opacity: o, transform: [{ scaleX: w }] }]} />;
          })}
        </View>
        <Button title={last ? 'Start my workspace' : 'Next'} trailingIcon={last ? undefined : 'arrow-forward'} size="lg" fullWidth onPress={next} />
        <Button title="Explore with sample data" variant="link" fullWidth loading={exploring} onPress={explore} />
        <View style={styles.note}>
          <Icon name="lock-closed-outline" size={14} color="textMuted" />
          <Text variant="caption" color="textMuted">No account needed. Works offline. Your work stays on this phone.</Text>
        </View>
      </View>

      {!introDone && !reduce ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.intro, { opacity: intro.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }), transform: [{ translateY: intro.interpolate({ inputRange: [0, 1], outputRange: [0, -(height - headerH)] }) }] }]}
        >
          <Animated.View style={{ opacity: symbol, transform: [{ scale: symbol.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }}>
            <LogoSymbol size={88} ring={brandColors.paper} />
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  wordmark: { fontFamily: fonts.brand, fontSize: 24, lineHeight: 30, color: brandColors.paper },
  titles: { marginTop: space.lg, height: 88 },
  title: { fontFamily: fonts.bold, fontSize: 33, lineHeight: 38, letterSpacing: -0.8, color: brandColors.paper },
  page: { paddingHorizontal: gutter, alignItems: 'center', justifyContent: 'center', gap: space.md },
  body: { maxWidth: 340 },
  footer: { paddingHorizontal: gutter, gap: space.xs },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space.md, marginBottom: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  intro: { backgroundColor: brandColors.cobalt, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs },
});
