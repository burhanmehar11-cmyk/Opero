import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { View } from 'react-native';

import { LedgerRow, PageHeader, Rule, SectionTitle, SummaryRow } from '@/components/ledger';
import { SelectField } from '@/components/option-sheet';
import { Screen } from '@/components/screen';
import { EmptyState, LoadingState } from '@/components/states';
import { Text } from '@/components/text';
import { ProGate } from '@/components/pro-lock';
import { expensesCsv, invoicesCsv, paymentsCsv } from '@/features/reports/csv';
import { expensesByCategory, PERIOD_LABEL, periodRange, profitByCustomer, summarize, type PeriodKind } from '@/features/reports/repo';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { formatLocalDate } from '@/lib/dates';
import { formatAmount, formatCode } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

const PERIODS = Object.keys(PERIOD_LABEL) as PeriodKind[];

export default function Reports() {
  return <ProGate feature="reports"><ReportsScreen /></ProGate>;
}

function ReportsScreen() {
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const [kind, setKind] = useState<PeriodKind>('this_month');
  const period = periodRange(kind, today);
  const q = useLiveQuery(
    async () => {
      const [summary, customers, categories] = await Promise.all([
        summarize(db, ws.id, period.from, period.to),
        profitByCustomer(db, ws.id, period.from, period.to),
        expensesByCategory(db, ws.id, period.from, period.to),
      ]);
      return { summary, customers, categories };
    },
    ['documents', 'payment_records', 'expenses', 'customers'],
    [db, ws.id, period.from, period.to],
  );

  const [exportCsv] = useAction(async (what: 'invoices' | 'payments' | 'expenses') => {
    const build = { invoices: invoicesCsv, payments: paymentsCsv, expenses: expensesCsv }[what];
    const file = new File(Paths.cache, `opero-${what}-${period.from}-to-${period.to}.csv`);
    if (file.exists) file.delete();
    file.create();
    file.write(await build(db, ws.id, period.from, period.to));
    await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: `Opero ${what}`, UTI: 'public.comma-separated-values-text' });
  }, `Couldn't export`);

  const d = q.data;
  const range = `${formatLocalDate(period.from, ws.locale, { day: 'numeric', month: 'short' })} – ${formatLocalDate(period.to, ws.locale, { day: 'numeric', month: 'short', year: 'numeric' })}`;

  return (
    <Screen onRefresh={q.refresh}>
      <PageHeader title="Reports" subtitle={range} />
      <SelectField label="Period" value={kind} options={PERIODS.map((p) => ({ value: p, label: PERIOD_LABEL[p] }))} onChange={setKind} />
      {q.loading ? <LoadingState /> : null}
      {d && !d.summary.length ? <EmptyState icon="stats-chart-outline" title="Nothing in this period" message="Issued invoices, payments and expenses will show up here." /> : null}
      {d?.summary.map((s) => (
        <View key={s.currency} style={{ gap: space.sm }}>
          <SectionTitle title={s.currency} />
          <SummaryRow label="Received" value={formatCode(s.received, s.currency, ws.locale)} hint="Payments recorded in this period" />
          <SummaryRow label="Expenses" value={`−${formatAmount(s.expenses, s.currency, ws.locale)}`} />
          <Rule />
          <SummaryRow label="Profit (cash)" value={formatCode(s.profit, s.currency, ws.locale)} strong color={s.profit < 0 ? 'danger' : undefined} />
          <SummaryRow label={`Invoiced · ${s.invoiceCount}`} value={formatAmount(s.invoiced, s.currency, ws.locale)} hint="Issued in this period, excluding void" />
          {s.taxInvoiced ? <SummaryRow label="Tax on invoices" value={formatAmount(s.taxInvoiced, s.currency, ws.locale)} /> : null}
          {s.taxOnExpenses ? <SummaryRow label="Tax on expenses" value={formatAmount(s.taxOnExpenses, s.currency, ws.locale)} /> : null}
        </View>
      ))}
      {d?.customers.length ? (
        <View>
          <SectionTitle title="Profit by customer" />
          {d.customers.slice(0, 10).map((c) => (
            <LedgerRow key={`${c.customer_id}-${c.currency}`} title={c.name.replace(/^Sample · /, '')} meta={`Received ${formatAmount(c.received, c.currency, ws.locale)} · costs ${formatAmount(c.expenses, c.currency, ws.locale)}`} value={formatAmount(c.profit, c.currency, ws.locale)} valueMeta={c.currency} valueColor={c.profit < 0 ? 'danger' : 'text'} chevron={false} />
          ))}
        </View>
      ) : null}
      {d?.categories.length ? (
        <View>
          <SectionTitle title="Expenses by category" />
          {d.categories.map((c) => <LedgerRow key={`${c.category}-${c.currency}`} title={c.category} value={formatAmount(c.total, c.currency, ws.locale)} valueMeta={c.currency} chevron={false} />)}
        </View>
      ) : null}
      <View>
        <SectionTitle title="Export for your accountant" />
        <LedgerRow icon="document-text-outline" title="Invoices (CSV)" onPress={() => exportCsv('invoices')} />
        <LedgerRow icon="cash-outline" title="Payments (CSV)" onPress={() => exportCsv('payments')} />
        <LedgerRow icon="wallet-outline" title="Expenses (CSV)" onPress={() => exportCsv('expenses')} divider={false} />
      </View>
      <Text variant="caption" color="textMuted">Figures come straight from your records, per currency. Opero doesn’t give tax or accounting advice — check with your accountant what applies to you.</Text>
    </Screen>
  );
}
