import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme-provider';

import { FadeIn } from './motion';
import { usePane } from './pane';
import { CONTENT_MAX_WIDTH } from '@/theme/size-class';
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
  // A pane beside a list has no native header above it, so it pads for the status bar itself.
  const { embedded } = usePane();
  const padding = [
    styles.content,
    styles.column,
    (topInset || embedded) && { paddingTop: insets.top + space.md },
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
          <View style={styles.footerInner}>{footer}</View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: gutter, paddingTop: space.md, gap: space.xl },
  footer: { paddingHorizontal: gutter, paddingTop: space.md },
  // Same width as the content column inside its padding.
  footerInner: { gap: space.xs, width: '100%', maxWidth: CONTENT_MAX_WIDTH - 2 * gutter, alignSelf: 'center' },
  // Phones fill the width; on foldables and tablets content keeps a readable centred column.
  column: { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
});
