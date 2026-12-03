import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { LedgerRow, PageHeader, SectionTitle, SummaryRow } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { EmptyState, LoadingState } from '@/components/states';
import { listExpenses, type ExpenseListItem } from '@/features/expenses/repo';
import { periodRange } from '@/features/reports/repo';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { formatLocalDate } from '@/lib/dates';
import { formatAmount, formatCode } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';

export default function Expenses() {
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const q = useLiveQuery(() => listExpenses(db, ws.id, { limit: 300 }), ['expenses', 'customers'], [db, ws.id]);

  if (q.loading) return <LoadingState />;
  const rows = q.data ?? [];
  const month = periodRange('this_month', today);
  const thisMonth = new Map<string, number>();
  for (const e of rows) if (e.spent_on >= month.from && e.spent_on <= month.to) thisMonth.set(e.currency, (thisMonth.get(e.currency) ?? 0) + e.amount_minor);
  const byMonth = new Map<string, ExpenseListItem[]>();
  for (const e of rows) byMonth.set(e.spent_on.slice(0, 7), [...(byMonth.get(e.spent_on.slice(0, 7)) ?? []), e]);

  return (
    <Screen footer={<Button title="Add expense" size="lg" fullWidth onPress={() => router.push('/expenses/edit')} />} onRefresh={q.refresh}>
      <PageHeader title="Expenses" subtitle="What the business spent. Link costs to a customer to see profit per job." />
      {!rows.length ? <EmptyState icon="wallet-outline" title="No expenses yet" message="Add materials, software, travel and other costs — with a photo of the receipt." /> : null}
      {thisMonth.size ? (
        <View>
          <SectionTitle title="This month" action="Reports" onAction={() => router.push('/reports')} />
          {[...thisMonth.entries()].map(([c, total]) => <SummaryRow key={c} label={`Spent · ${c}`} value={formatCode(total, c, ws.locale)} strong />)}
        </View>
      ) : null}
      {[...byMonth.entries()].map(([m, list]) => (
        <View key={m}>
          <SectionTitle title={formatLocalDate(`${m}-01`, ws.locale, { month: 'long', year: 'numeric' })} />
          {list.map((e) => (
            <LedgerRow
              key={e.id}
              icon={e.receipt_uri ? 'receipt-outline' : 'wallet-outline'}
              title={e.vendor ?? e.category}
              meta={[formatLocalDate(e.spent_on, ws.locale, { day: 'numeric', month: 'short' }), e.vendor ? e.category : null, e.customer_name?.replace(/^Sample · /, '')].filter(Boolean).join(' · ')}
              value={formatAmount(e.amount_minor, e.currency, ws.locale)}
              valueMeta={e.currency}
              onPress={() => router.push({ pathname: '/expenses/edit', params: { id: e.id } })}
            />
          ))}
        </View>
      ))}
    </Screen>
  );
}
