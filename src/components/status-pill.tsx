import { StyleSheet, View } from 'react-native';

import { STATUS_LABEL, type DisplayStatus } from '@/features/documents/repo';
import type { ColorRoles } from '@/theme/colors';
import { useTheme } from '@/theme/theme-provider';
import { space } from '@/theme/tokens';

import { Icon, type IconName } from './icon';
import { Text } from './text';

/** Status always carries text + icon, never color alone. */
const TONE: Record<DisplayStatus, [keyof ColorRoles, keyof ColorRoles, IconName | null]> = {
  draft: ['onPrimarySoft', 'primarySoft', null],
  issued: ['info', 'infoSoft', null],
  sent: ['info', 'infoSoft', 'paper-plane-outline'],
  accepted: ['success', 'successSoft', 'checkmark'],
  paid: ['success', 'successSoft', 'checkmark-circle'],
  partially_paid: ['onPrimarySoft', 'primarySoft', 'pie-chart-outline'],
  overdue: ['danger', 'dangerSoft', 'alert-circle'],
  declined: ['danger', 'dangerSoft', 'close'],
  expired: ['warning', 'warningSoft', 'time-outline'],
  void: ['textMuted', 'surfaceSunken', 'remove-circle-outline'],
};

export function StatusPill({ status }: { status: DisplayStatus }) {
  const { colors } = useTheme();
  const [fg, bg, icon] = TONE[status];
  return (
    <View style={[styles.pill, { backgroundColor: colors[bg] }]} accessible accessibilityLabel={`Status: ${STATUS_LABEL[status]}`}>
      {icon ? <Icon name={icon} size={13} color={fg} /> : null}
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
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space.sm, paddingVertical: 3, borderRadius: 6, alignSelf: 'flex-start' },
});
