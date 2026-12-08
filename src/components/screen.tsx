import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme-provider';

import { FadeIn } from './motion';
import { gutter, space } from '@/theme/tokens';

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  /** Pad for the top safe area (screens without a native header). */
  topInset?: boolean;
  /** Extra bottom padding, e.g. above the tab bar. */
  bottomInset?: boolean;
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function Screen({ children, scroll = true, topInset, bottomInset = true, footer, contentStyle, onRefresh, refreshing = false }: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const padding = [
    styles.content,
    topInset && { paddingTop: insets.top + space.md },
    bottomInset && !footer && { paddingBottom: insets.bottom + space.xxxl },
    contentStyle,
  ];
  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: colors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      <FadeIn style={styles.flex} distance={8}>
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={padding}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentInsetAdjustmentBehavior="automatic"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, padding]}>{children}</View>
      )}
      </FadeIn>
      {footer && (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.md), backgroundColor: colors.background }]}>
          {footer}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: gutter, paddingTop: space.md, gap: space.xl },
  footer: { paddingHorizontal: gutter, paddingTop: space.md, gap: space.xs },
});
