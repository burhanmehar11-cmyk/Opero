import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSizeClass } from '@/theme/size-class';
import { useTheme } from '@/theme/theme-provider';
import { space } from '@/theme/tokens';

import { Icon, type IconName } from './icon';
import { Text } from './text';

const ICONS: Record<string, [IconName, IconName]> = {
  index: ['today-outline', 'today'],
  customers: ['person-outline', 'person'],
  documents: ['document-text-outline', 'document-text'],
  more: ['ellipsis-horizontal', 'ellipsis-horizontal'],
};

/**
 * Root tab bar: Today · Customers · Capture · Documents · More. Capture is not a tab
 * destination — it opens a modal and returns to the tab you were on when dismissed.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // Unfolded foldables and tablets get a navigation rail on the left (D-046).
  const rail = useSizeClass() === 'expanded';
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
        style={rail ? styles.railTab : styles.tab}
      >
        <Icon name={focused ? on : off} size={24} color={focused ? 'primary' : 'textMuted'} />
        <Text variant="caption" color={focused ? 'primary' : 'textMuted'} maxFontSizeMultiplier={1.25} numberOfLines={1} style={focused && styles.active}>
          {label}
        </Text>
      </Pressable>
    );
  };

  const capture = (
    <Pressable
        accessibilityRole="button"
        accessibilityLabel="Capture"
        accessibilityHint="Type or record a request — a quote, invoice, task, customer or note. Nothing is saved until you confirm."
        onPress={() => router.push('/capture')}
        style={rail ? styles.railTab : styles.tab}
      >
        <View style={[styles.mic, { backgroundColor: colors.primary }]}>
          <Icon name="mic" size={22} color="onPrimary" />
        </View>
        <Text variant="caption" color="textMuted" maxFontSizeMultiplier={1.25}>Capture</Text>
      </Pressable>
  );

  if (rail) {
    return (
      <View style={[styles.rail, { backgroundColor: colors.background, borderRightColor: colors.border, paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg, paddingLeft: insets.left }]}>
        {capture}
        <View style={{ height: space.lg }} />
        {routes.map((r, i) => renderTab(r, i))}
      </View>
    );
  }

  return (
    <View style={[styles.bar, { backgroundColor: colors.background, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, space.sm) }]}>
      {routes.slice(0, half).map((r, i) => renderTab(r, i))}
      {capture}
      {routes.slice(half).map((r, i) => renderTab(r, i + half))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 52 },
  rail: { width: 96, borderRightWidth: StyleSheet.hairlineWidth, alignItems: 'stretch', gap: space.sm },
  railTab: { alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 64 },
  active: { fontWeight: '600' },
  mic: { width: 52, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
