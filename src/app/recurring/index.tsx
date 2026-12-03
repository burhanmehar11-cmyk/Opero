import { router } from 'expo-router';
import { useEffect } from 'react';
import { Alert, View } from 'react-native';

import { LedgerRow, PageHeader, SectionTitle } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { EmptyState, LoadingState } from '@/components/states';
import { Text } from '@/components/text';
import { FREQUENCY_LABEL, listRecurring, runDueRecurring, setRecurringStatus, type RecurringListItem } from '@/features/recurring/repo';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { formatLocalDate } from '@/lib/dates';
import { formatAmount } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

export default function RecurringList() {
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const q = useLiveQuery(() => listRecurring(db, ws.id), ['recurring_invoices', 'documents'], [db, ws.id]);

  useEffect(() => {
    runDueRecurring(db, ws, today).catch(() => undefined);
  }, [db, ws, today]);

  const manage = (r: RecurringListItem) => {
    const set = (s: 'active' | 'paused' | 'ended') => setRecurringStatus(db, ws.id, r.id, s, today).catch((e) => Alert.alert('Couldn’t update', e instanceof Error ? e.message : String(e)));
    const buttons = [
      r.status === 'active' ? { text: 'Pause', onPress: () => set('paused') } : { text: 'Resume', onPress: () => set('active') },
      { text: 'Stop repeating', style: 'destructive' as const, onPress: () => set('ended') },
      { text: 'Open invoice', onPress: () => router.push(`/documents/${r.template_document_id}`) },
      { text: 'Cancel', style: 'cancel' as const },
    ];
    Alert.alert(`${r.template_number} · ${FREQUENCY_LABEL[r.frequency]}`, r.status === 'paused' ? 'Paused. Resuming skips the dates you missed.' : undefined, buttons);
  };

  if (q.loading) return <LoadingState />;
  const rows = q.data ?? [];
  const live = rows.filter((r) => r.status !== 'ended');
  const ended = rows.filter((r) => r.status === 'ended');
  const row = (r: RecurringListItem) => (
    <LedgerRow
      key={r.id}
      icon="repeat-outline"
      title={r.customer_name?.replace(/^Sample · /, '') ?? r.title ?? r.template_number ?? 'Invoice'}
      meta={`${FREQUENCY_LABEL[r.frequency]} · ${r.status === 'paused' ? 'paused' : r.next_run_on ? `next ${formatLocalDate(r.next_run_on, ws.locale, { day: 'numeric', month: 'short' })}` : 'ended'} · from ${r.template_number}`}
      value={formatAmount(r.total_minor, r.currency, ws.locale)}
      valueMeta={r.currency}
      valueColor={r.status === 'active' ? 'text' : 'textMuted'}
      onPress={r.status === 'ended' ? () => router.push(`/documents/${r.template_document_id}`) : () => manage(r)}
    />
  );

  return (
    <Screen>
      <PageHeader title="Recurring invoices" subtitle="Retainers and regular work. Each date creates a draft for you to check and issue." />
      {!rows.length ? <EmptyState icon="repeat-outline" title="Nothing repeats yet" message="Open an issued invoice and choose “Repeat this invoice”." /> : null}
      {live.length ? <View>{live.map(row)}</View> : null}
      {ended.length ? <View><SectionTitle title="Ended" />{ended.map(row)}</View> : null}
      {rows.length ? <Text variant="caption" color="textMuted" style={{ marginTop: space.sm }}>Drafts are created when you open Opero on or after each date.</Text> : null}
    </Screen>
  );
}
