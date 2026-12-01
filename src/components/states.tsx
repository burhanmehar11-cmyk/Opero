import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme-provider';
import { space } from '@/theme/tokens';

import { Button } from './button';
import { Icon, type IconName } from './icon';
import { Text } from './text';

export function EmptyState({ icon, title, message, action, onAction }: { icon: IconName; title: string; message?: string; action?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty} accessible accessibilityLabel={[title, message].filter(Boolean).join('. ')}>
      <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
        <Icon name={icon} size={26} color="onPrimarySoft" />
      </View>
      <Text variant="heading" align="center">{title}</Text>
      {message ? <Text variant="callout" color="textMuted" align="center">{message}</Text> : null}
      {action && onAction ? <Button title={action} onPress={onAction} size="sm" style={{ marginTop: space.sm }} /> : null}
    </View>
  );
}

export function LoadingState({ label = 'Loading' }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.center} accessible accessibilityLabel={label} accessibilityRole="progressbar">
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.empty}>
      <Icon name="alert-circle-outline" size={28} color="danger" />
      <Text variant="heading" align="center">Something went wrong</Text>
      <Text variant="callout" color="textMuted" align="center">{message}</Text>
      {onRetry ? <Button title="Try again" variant="secondary" size="sm" onPress={onRetry} /> : null}
    </View>
  );
}

export function Banner({ tone = 'info', icon, title, message, action, onAction }: { tone?: 'info' | 'warning' | 'success' | 'danger'; icon?: IconName; title: string; message?: string; action?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  const bg = { info: colors.infoSoft, warning: colors.warningSoft, success: colors.successSoft, danger: colors.dangerSoft }[tone];
  return (
    <View style={[styles.banner, { backgroundColor: bg }]} accessibilityRole="summary">
      {icon ? <Icon name={icon} size={20} color={tone} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="subheading" color={tone}>{title}</Text>
        {message ? <Text variant="callout" color={tone}>{message}</Text> : null}
      </View>
      {action && onAction ? <Button title={action} variant="ghost" size="sm" onPress={onAction} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingVertical: space.xxxl, paddingHorizontal: space.xl },
  iconCircle: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxxl },
  banner: { flexDirection: 'row', gap: space.md, padding: space.md, borderRadius: 14, alignItems: 'center' },
});
