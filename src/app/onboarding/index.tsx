import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { LogoSymbol } from '@/components/logo';
import { Text } from '@/components/text';
import { createDemoWorkspace } from '@/features/workspace/demo';
import { useAction } from '@/hooks/use-action';
import { deviceTimeZone } from '@/lib/dates';
import { deviceCurrency, deviceLocale } from '@/lib/locale';
import { useDb } from '@/providers/database-provider';
import { brandColors } from '@/theme/palette';
import { fonts, motion, radius, space } from '@/theme/tokens';

const POINTS: { icon: IconName; title: string; body: string }[] = [
  { icon: 'mic-outline', title: 'Say it or type it', body: '“Quote Sarah $750 for branding and remind me Friday.” Review, then confirm.' },
  { icon: 'document-text-outline', title: 'Quotes & invoices that add up', body: 'Exact totals, clean PDFs and payments you can track.' },
  { icon: 'notifications-outline', title: 'Follow-through, handled', body: 'Tasks and reminders tied to the right customer.' },
];

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const db = useDb();
  const [fade] = useState(() => new Animated.Value(0));
  const [rise] = useState(() => new Animated.Value(16));
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      setReduceMotion(reduced);
      const duration = reduced ? motion.instant : motion.slow + 200;
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration, useNativeDriver: true }),
        Animated.timing(rise, { toValue: 0, duration, useNativeDriver: true }),
      ]).start();
    });
  }, [fade, rise]);

  const [explore, exploring] = useAction(async () => {
    await createDemoWorkspace(db, { currency: deviceCurrency(), locale: deviceLocale(), timezone: deviceTimeZone() });
    router.replace('/(tabs)');
  });

  return (
    <LinearGradient colors={[brandColors.spruce, brandColors.spruceInk]} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={styles.flex}>
      <View style={[styles.flex, { paddingTop: insets.top + space.xxxl, paddingBottom: insets.bottom + space.lg }]}>
        <Animated.View style={[styles.hero, { opacity: fade, transform: reduceMotion ? [] : [{ translateY: rise }] }]}>
          <LogoSymbol size={64} ring={brandColors.paper} />
          <Text style={styles.wordmark} accessibilityRole="header" maxFontSizeMultiplier={1.3}>opero</Text>
          <Text style={styles.tagline} maxFontSizeMultiplier={1.5}>Your business, handled.</Text>
        </Animated.View>

        <Animated.View style={[styles.points, { opacity: fade }]}>
          {POINTS.map((p) => (
            <View key={p.title} style={styles.point} accessible accessibilityLabel={`${p.title}. ${p.body}`}>
              <View style={styles.pointIcon}>
                <Icon name={p.icon} size={20} rawColor={brandColors.ink} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.pointTitle} maxFontSizeMultiplier={1.6}>{p.title}</Text>
                <Text style={styles.pointBody} maxFontSizeMultiplier={1.6}>{p.body}</Text>
              </View>
            </View>
          ))}
        </Animated.View>

        <View style={styles.actions}>
          <Button title="Set up my business" variant="accent" size="lg" fullWidth onPress={() => router.push('/onboarding/setup')} />
          <Button title="Explore with sample data" variant="inverse" fullWidth loading={exploring} onPress={explore} />
          <Text style={styles.fine} maxFontSizeMultiplier={1.6}>
            No account needed. Your data stays on this device and works offline.
          </Text>
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { alignItems: 'center', gap: space.sm, paddingHorizontal: space.xl },
  wordmark: { fontFamily: fonts.display, fontSize: 52, lineHeight: 60, color: brandColors.paper, letterSpacing: -0.6, marginTop: space.md },
  tagline: { fontFamily: fonts.medium, fontSize: 18, lineHeight: 24, color: brandColors.mint },
  points: { flex: 1, justifyContent: 'center', gap: space.xl, paddingHorizontal: space.xl, paddingVertical: space.xl },
  point: { flexDirection: 'row', gap: space.lg, alignItems: 'flex-start' },
  pointIcon: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: brandColors.signal, alignItems: 'center', justifyContent: 'center' },
  pointTitle: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, color: brandColors.paper },
  pointBody: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: 'rgba(247,245,240,0.78)' },
  actions: { paddingHorizontal: space.xl, gap: space.sm },
  fine: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: 'rgba(247,245,240,0.7)', textAlign: 'center', marginTop: space.xs },
});
