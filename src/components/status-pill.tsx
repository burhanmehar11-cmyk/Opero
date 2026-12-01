import { StyleSheet, View } from 'react-native';

import { STATUS_LABEL, type DisplayStatus } from '@/features/documents/repo';
import type { ColorRoles } from '@/theme/colors';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

import { Text } from './text';

const TONE: Record<DisplayStatus, [keyof ColorRoles, keyof ColorRoles]> = {
  draft: ['textMuted', 'surfaceSunken'],
  issued: ['info', 'infoSoft'],
  sent: ['info', 'infoSoft'],
  accepted: ['success', 'successSoft'],
  paid: ['success', 'successSoft'],
  partially_paid: ['warning', 'warningSoft'],
  overdue: ['danger', 'dangerSoft'],
  declined: ['danger', 'dangerSoft'],
  expired: ['warning', 'warningSoft'],
  void: ['textMuted', 'surfaceSunken'],
};

export function StatusPill({ status }: { status: DisplayStatus }) {
  const { colors } = useTheme();
  const [fg, bg] = TONE[status];
  return (
    <View style={[styles.pill, { backgroundColor: colors[bg] }]} accessibilityLabel={`Status: ${STATUS_LABEL[status]}`}>
      <Text variant="caption" color={fg}>{STATUS_LABEL[status]}</Text>
    </View>
  );
}

export function Tag({ label, tone = 'textMuted', bg = 'surfaceSunken' }: { label: string; tone?: keyof ColorRoles; bg?: keyof ColorRoles }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.pill, { backgroundColor: colors[bg] }]}>
      <Text variant="caption" color={tone}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { paddingHorizontal: space.sm, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start' },
});
