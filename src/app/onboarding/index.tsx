import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Wordmark } from '@/components/logo';
import { Text } from '@/components/text';
import { createDemoWorkspace } from '@/features/workspace/demo';
import { useAction } from '@/hooks/use-action';
import { deviceTimeZone } from '@/lib/dates';
import { deviceCurrency, deviceLocale } from '@/lib/locale';
import { useDb } from '@/providers/database-provider';
import { useTheme } from '@/theme/theme-provider';
import { gutter, motion, radius, space } from '@/theme/tokens';

/** Welcome: show the outcome (a quote and its follow-up), then start. */
export default function Welcome() {
  const insets = useSafeAreaInsets();
  const db = useDb();
  const { colors } = useTheme();
  const [fade] = useState(() => new Animated.Value(0));

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      Animated.timing(fade, { toValue: 1, duration: reduced ? motion.instant : motion.slow, useNativeDriver: true }).start();
    });
  }, [fade]);

  const [explore, exploring] = useAction(async () => {
    await createDemoWorkspace(db, { currency: deviceCurrency(), locale: deviceLocale(), timezone: deviceTimeZone() });
    router.replace('/(tabs)');
  });

  return (
    <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top + space.xl, paddingBottom: Math.max(insets.bottom, space.lg) }]}>
      <Animated.View style={[styles.flex, styles.body, { opacity: fade }]}>
        <Wordmark size={30} color="textMuted" />
        <Text variant="display" accessibilityRole="header" style={styles.statement}>
          Finish the quote and remember the follow-up before your next call.
        </Text>
        <Text variant="body" color="textMuted">
          Say or type what you agreed. Opero prepares the quote and the reminder — you check them, then confirm.
        </Text>

        {/* Illustrative outcome — clearly labelled, not user data. */}
        <View style={[styles.example, { backgroundColor: colors.surface, borderColor: colors.border }]} accessible accessibilityLabel="Example result: a quote for Sarah Malik, USD 750, and a follow-up on Friday 4 December at 10 AM">
          <Text variant="overline" color="textMuted">Example</Text>
          <View style={[styles.exampleRow, { borderBottomColor: colors.border }]}>
            <Icon name="document-text-outline" size={20} color="primary" />
            <View style={styles.flex}>
              <Text variant="bodyStrong">Quote · Sarah Malik</Text>
              <Text variant="callout" color="textMuted">Brand identity design</Text>
            </View>
            <Text variant="bodyStrong" tabular>USD 750.00</Text>
          </View>
          <View style={styles.exampleRow}>
            <Icon name="alarm-outline" size={20} color="primary" />
            <View style={styles.flex}>
              <Text variant="bodyStrong">Follow up on the quote</Text>
              <Text variant="callout" color="textMuted">Fri, 4 Dec · 10:00 AM</Text>
            </View>
          </View>
        </View>
      </Animated.View>

      <View style={styles.actions}>
        <Button title="Start my workspace" size="lg" fullWidth onPress={() => router.push('/onboarding/setup')} />
        <Button title="Explore with sample data" variant="link" fullWidth loading={exploring} onPress={explore} />
        <Text variant="caption" color="textMuted" align="center">No account needed. Works offline. Your work stays on this device.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: gutter, gap: space.lg, justifyContent: 'center' },
  statement: { marginTop: space.md },
  example: { borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: space.lg, paddingTop: space.md, marginTop: space.md },
  exampleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: 0 },
  actions: { paddingHorizontal: gutter, gap: space.xs },
});
