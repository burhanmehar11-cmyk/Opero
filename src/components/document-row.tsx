import { Pressable, StyleSheet, View } from 'react-native';

import { useOpen } from '@/components/pane';
import { deriveState, typeLabel, type DocumentListItem } from '@/features/documents/repo';
import { formatLocalDate } from '@/lib/dates';
import { formatCode, formatMoney } from '@/lib/money';
import { useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { space, touchTarget } from '@/theme/tokens';

import { StatusPill } from './status-pill';
import { Text } from './text';

export function DocumentRow({ doc, today, showCustomer = true, divider = true }: { doc: DocumentListItem; today: string; showCustomer?: boolean; divider?: boolean }) {
  const open = useOpen();
  const ws = useWorkspace();
  const { colors } = useTheme();
  const s = deriveState(doc, today);
  const amount = doc.type === 'invoice' && s.isOpen && s.paid > 0 ? s.balance : doc.total_minor;
  const dateLabel = doc.type === 'invoice' && s.isOpen && doc.due_date
    ? `Due ${formatLocalDate(doc.due_date, ws.locale, { day: 'numeric', month: 'short' })}`
    : formatLocalDate(doc.issue_date, ws.locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const title = doc.number ?? `Draft ${typeLabel(doc.type).toLowerCase()}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${typeLabel(doc.type)} ${title}, ${doc.customer_name ?? 'no customer'}, ${formatMoney(amount, doc.currency, ws.locale)}, ${s.displayStatus.replace('_', ' ')}`}
      onPress={() => open(`/documents/${doc.id}`)}
      style={({ pressed }) => [styles.row, divider && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }, pressed && { opacity: 0.6 }]}
    >
      <View style={styles.left}>
        <Text variant="bodyStrong" numberOfLines={1}>{showCustomer ? doc.customer_name ?? 'No customer' : doc.title ?? title}</Text>
        <Text variant="callout" color="textMuted" numberOfLines={1}>{[title, dateLabel].join(' · ')}</Text>
      </View>
      <View style={styles.right}>
        <Text variant="bodyStrong" tabular>{formatCode(amount, doc.currency, ws.locale)}</Text>
        <StatusPill status={s.displayStatus} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, minHeight: touchTarget + 16 },
  left: { flex: 1, gap: 2 },
  right: { alignItems: 'flex-end', gap: 4 },
});
