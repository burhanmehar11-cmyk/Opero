import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

import { Icon, type IconName } from './icon';
import { LogoSymbol } from './logo';
import { Text } from './text';

const ICONS: Record<string, [IconName, IconName]> = {
  index: ['sunny-outline', 'sunny'],
  customers: ['people-outline', 'people'],
  documents: ['document-text-outline', 'document-text'],
  more: ['ellipsis-horizontal-circle-outline', 'ellipsis-horizontal-circle'],
};

/** Bottom tabs with a raised central Capture action (Today · Customers · Capture · Documents · More). */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const routes = state.routes;
  const half = Math.ceil(routes.length / 2);

  const renderTab = (route: (typeof routes)[number], index: number) => {
    const focused = state.index === index;
    const { options } = descriptors[route.key]!;
    const label = (options.title ?? route.name) as string;
    const [off, on] = ICONS[route.name] ?? ['ellipse-outline', 'ellipse'];
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={label}
        onPress={() => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        }}
        style={styles.tab}
      >
        <Icon name={focused ? on : off} size={23} color={focused ? 'primary' : 'textSubtle'} />
        <Text variant="caption" color={focused ? 'primary' : 'textSubtle'} maxFontSizeMultiplier={1.3} numberOfLines={1}>{label}</Text>
      </Pressable>
    );
  };

  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, space.sm) }]}>
      {routes.slice(0, half).map((r, i) => renderTab(r, i))}
      <View style={styles.centerSlot}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Capture"
          accessibilityHint="Type or say what you need: a quote, invoice, task, customer or note"
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            router.push('/capture');
          }}
          style={({ pressed }) => [styles.capture, { backgroundColor: colors.primary, borderColor: colors.surface, transform: [{ scale: pressed ? 0.95 : 1 }] }]}
        >
          <LogoSymbol size={30} ring={colors.onPrimary} />
        </Pressable>
        <Text variant="caption" color="textMuted" maxFontSizeMultiplier={1.3}>Capture</Text>
      </View>
      {routes.slice(half).map((r, i) => renderTab(r, i + half))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.xs },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 50 },
  centerSlot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 2 },
  capture: { width: 60, height: 60, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', marginTop: -22, borderWidth: 4 },
});
