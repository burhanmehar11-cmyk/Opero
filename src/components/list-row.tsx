import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ColorRoles } from '@/theme/colors';
import { useTheme } from '@/theme/theme-provider';
import { radius, space, touchTarget } from '@/theme/tokens';

import { Icon, type IconName } from './icon';
import { Text } from './text';

export interface ListRowProps {
  title: string;
  subtitle?: string | null;
  meta?: string | null;
  icon?: IconName;
  iconColor?: keyof ColorRoles;
  right?: ReactNode;
  chevron?: boolean;
  destructive?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityHint?: string;
}

export function ListRow({ title, subtitle, meta, icon, iconColor, right, chevron, destructive, onPress, onLongPress, accessibilityHint }: ListRowProps) {
  const { colors } = useTheme();
  const content = (
    <View style={styles.row}>
      {icon && (
        <View style={[styles.iconWrap, { backgroundColor: destructive ? colors.dangerSoft : colors.primarySoft }]}>
          <Icon name={icon} size={18} color={destructive ? 'danger' : iconColor ?? 'onPrimarySoft'} />
        </View>
      )}
      <View style={styles.body}>
        <Text variant="bodyStrong" color={destructive ? 'danger' : 'text'} numberOfLines={2}>{title}</Text>
        {subtitle ? <Text variant="callout" color="textMuted" numberOfLines={2}>{subtitle}</Text> : null}
      </View>
      {meta ? <Text variant="callout" color="textMuted" tabular>{meta}</Text> : null}
      {right}
      {onPress && chevron !== false ? <Icon name="chevron-forward" size={18} color="textSubtle" /> : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, subtitle, meta].filter(Boolean).join(', ')}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [pressed && { backgroundColor: colors.surfaceSunken }, styles.pressable]}
    >
      {content}
    </Pressable>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const { colors } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: inset }} />;
}

const styles = StyleSheet.create({
  pressable: { borderRadius: radius.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: touchTarget + 8, paddingVertical: space.sm, paddingHorizontal: space.md },
  iconWrap: { width: 34, height: 34, borderRadius: radius.sm + 2, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
});
