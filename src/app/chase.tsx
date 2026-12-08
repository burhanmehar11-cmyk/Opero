import { router } from 'expo-router';
import { View } from 'react-native';

import { LedgerRow, PageHeader, SectionTitle } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { EmptyState, LoadingState } from '@/components/states';
import { Text } from '@/components/text';
import { ProGate } from '@/components/pro-lock';
import { CHASE_LABEL, listChase, type ChaseItem, type ChaseReason } from '@/features/chase/repo';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { formatRelativeInstant } from '@/lib/dates';
import { formatAmount } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

export default function ChaseList() {
  return <ProGate feature="chase"><ChaseListScreen /></ProGate>;
}

function ChaseListScreen() {
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const q = useLiveQuery(() => listChase(db, ws.id, today), ['documents', 'payment_records', 'activity_events', 'customers'], [db, ws.id, today]);

  if (q.loading) return <LoadingState />;
  const items = q.data ?? [];
  const fresh = items.filter((i) => !i.remindedRecently);
  const recent = items.filter((i) => i.remindedRecently);
  const groups = new Map<ChaseReason, ChaseItem[]>();
  for (const i of fresh) groups.set(i.reason, [...(groups.get(i.reason) ?? []), i]);

  const meta = (i: ChaseItem) => {
    const ref = `${i.doc.type === 'quote' ? 'Quote' : 'Invoice'} ${i.doc.number ?? ''}`;
    const when =
      i.reason === 'overdue' ? `${i.days} ${i.days === 1 ? 'day' : 'days'} overdue`
      : i.reason === 'quote_waiting' ? `sent ${i.days} days ago`
      : i.reason === 'deposit_due' ? 'deposit not paid yet'
      : i.days <= 0 ? 'today' : `in ${i.days} ${i.days === 1 ? 'day' : 'days'}`;
    const last = i.lastRemindedAt ? ` · reminded ${formatRelativeInstant(i.lastRemindedAt, ws.timezone, ws.locale).split(',')[0]}` : '';
    return `${ref} · ${when}${last}`;
  };
  const row = (i: ChaseItem) => (
    <LedgerRow
      key={i.doc.id}
      title={i.customer.name?.replace(/^Sample · /, '') ?? 'No customer'}
      meta={meta(i)}
      value={formatAmount(i.amount, i.doc.currency, ws.locale)}
      valueMeta={i.doc.currency}
      valueColor={i.reason === 'overdue' ? 'danger' : 'text'}
      onPress={() => router.push({ pathname: '/remind', params: { documentId: i.doc.id } })}
    />
  );

  return (
    <Screen onRefresh={q.refresh}>
      <PageHeader title="Get paid" subtitle="Who to remind today. Opero drafts the message — you send it from WhatsApp, Messages or email." />
      {!items.length ? (
        <EmptyState icon="checkmark-done-outline" title="Nothing to chase" message="No overdue invoices, unpaid deposits or quotes waiting for an answer." />
      ) : null}
      {[...groups.entries()].map(([reason, list]) => (
        <View key={reason}>
          <SectionTitle title={`${CHASE_LABEL[reason]} · ${list.length}`} />
          {list.map(row)}
        </View>
      ))}
      {recent.length ? (
        <View>
          <SectionTitle title="Reminded in the last 2 days" />
          {recent.map(row)}
        </View>
      ) : null}
      {items.length ? <Text variant="caption" color="textMuted" style={{ marginTop: space.sm }}>Quotes appear 3 days after issue. Invoices appear when a deposit is unpaid, 3 days before they’re due and when overdue.</Text> : null}
    </Screen>
  );
}
