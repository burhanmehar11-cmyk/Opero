import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

import { Divider } from './list-row';
import { Text } from './text';

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.header}>
      <Text variant="overline" color="textMuted" accessibilityRole="header">{title}</Text>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={12}>
          <Text variant="subheading" color="primary">{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Grouped list container with hairline dividers between rows. */
export function Group({ children, title, action, onAction, footer }: { children: ReactNode; title?: string; action?: string; onAction?: () => void; footer?: string }) {
  const { colors } = useTheme();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.wrap}>
      {title ? <SectionHeader title={title} action={action} onAction={onAction} /> : null}
      <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {items.map((child, i) => (
          <Fragment key={i}>
            {i > 0 && <Divider inset={space.md} />}
            {child}
          </Fragment>
        ))}
      </View>
      {footer ? <Text variant="caption" color="textMuted" style={styles.footer}>{footer}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.xs },
  group: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  footer: { paddingHorizontal: space.xs },
});
