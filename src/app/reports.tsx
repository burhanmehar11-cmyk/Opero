import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { LedgerRow, PageHeader, Rule, SectionTitle, SummaryRow } from '@/components/ledger';
import { SelectPill } from '@/components/select-pill';
import { Segmented } from '@/components/segmented';
import { TrendChart } from '@/components/trend-chart';
import { listCustomers } from '@/features/customers/repo';
import { invoiceReport, reportCurrencies, type Ranked } from '@/features/reports/dashboard';
import { useTheme } from '@/theme/theme-provider';
import { Screen } from '@/components/screen';
import { EmptyState, LoadingState } from '@/components/states';
import { Text } from '@/components/text';
import { ProGate } from '@/components/pro-lock';
import { expensesCsv, invoicesCsv, paymentsCsv } from '@/features/reports/csv';
import { ALL_PERIODS, expensesByCategory, PERIOD_LABEL, periodRange, profitByCustomer, summarize, type PeriodKind } from '@/features/reports/repo';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { formatLocalDate } from '@/lib/dates';
import { formatAmount, formatCode } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { radius, space } from '@/theme/tokens';


export default function Reports() {
  return <ProGate feature="reports"><ReportsScreen /></ProGate>;
}

function ReportsScreen() {
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const [kind, setKind] = useState<PeriodKind>('this_month');
  const [client, setClient] = useState('all');
  const [item, setItem] = useState('all');
  const [pickedCurrency, setCurrency] = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<'bar' | 'line'>('bar');
  const period = periodRange(kind, today);
  const meta = useLiveQuery(
    async () => ({ currencies: await reportCurrencies(db, ws.id), customers: await listCustomers(db, ws.id) }),
    ['documents', 'customers'],
    [db, ws.id],
  );
  const currencies = meta.data?.currencies ?? [];
  const currency = pickedCurrency && currencies.includes(pickedCurrency) ? pickedCurrency : (currencies.includes(ws.currency) ? ws.currency : currencies[0] ?? ws.currency);
  const dash = useLiveQuery(
    () => invoiceReport(db, ws.id, { period, today, currency, customerId: client === 'all' ? null : client, item: item === 'all' ? null : item }),
    ['documents', 'payment_records', 'document_items', 'customers'],
    [db, ws.id, period.from, period.to, today, currency, client, item],
  );
  // Item filter choices come from the unfiltered period so picking one never hides the rest.
  const itemChoices = useLiveQuery(
    async () => (await invoiceReport(db, ws.id, { period, today, currency })).items,
    ['documents', 'document_items'],
    [db, ws.id, period.from, period.to, today, currency],
  );
  const clientOptions = useMemo(() => [{ value: 'all', label: 'All clients' }, ...(meta.data?.customers ?? []).map((c) => ({ value: c.id, label: c.name }))], [meta.data]);
  const itemOptions = useMemo(() => [{ value: 'all', label: 'All items' }, ...(itemChoices.data ?? []).map((i) => ({ value: i.key, label: i.label }))], [itemChoices.data]);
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
  const range = kind === 'all' ? 'All time' : `${formatLocalDate(period.from, ws.locale, { day: 'numeric', month: 'short' })} – ${formatLocalDate(period.to, ws.locale, { day: 'numeric', month: 'short', year: 'numeric' })}`;

  return (
    <Screen onRefresh={q.refresh}>
      <PageHeader title="Report" subtitle={range} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: space.sm }}>
        <SelectPill title="Period" value={kind} options={ALL_PERIODS.map((p) => ({ value: p, label: PERIOD_LABEL[p] }))} onChange={setKind} />
        <SelectPill title="Client" value={client} options={clientOptions} onChange={setClient} searchable />
        <SelectPill title="Item" value={item} options={itemOptions} onChange={setItem} searchable />
        {currencies.length > 1 ? <SelectPill title="Currency" value={currency} options={currencies.map((c) => ({ value: c, label: c }))} onChange={setCurrency} /> : null}
      </ScrollView>
      {dash.data ? <InvoiceDashboard r={dash.data} locale={ws.locale} chartMode={chartMode} setChartMode={setChartMode} /> : <LoadingState />}
      <SectionTitle title="Cash and profit" />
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

function InvoiceDashboard({ r, locale, chartMode, setChartMode }: { r: Awaited<ReturnType<typeof invoiceReport>>; locale: string; chartMode: 'bar' | 'line'; setChartMode: (m: 'bar' | 'line') => void }) {
  const { colors } = useTheme();
  const pct = (v: number) => (r.total ? Math.round((v / r.total) * 100) : 0);
  const slices = [
    { key: 'paid', label: 'Paid', s: r.paid, color: colors.success, filter: 'paid' },
    { key: 'unpaid', label: 'Unpaid', s: r.unpaid, color: colors.info, filter: 'open' },
    { key: 'overdue', label: 'Overdue', s: r.overdue, color: colors.danger, filter: 'overdue' },
  ] as const;
  const open = (filter: string) => router.push({ pathname: '/documents', params: { tab: 'invoice', filter, currency: r.currency } });
  return (
    <View style={{ gap: space.lg }}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text variant="caption" color="textMuted">Total invoiced · {r.count} invoice{r.count === 1 ? '' : 's'}</Text>
        <Text variant="title" tabular>{formatCode(r.total, r.currency, locale)}</Text>
        {/* Paid / unpaid / overdue share of the total, with a 2 px surface gap between segments. */}
        <View style={[styles.bar, { backgroundColor: colors.border }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {r.total ? slices.filter((x) => x.s.amount > 0).map((x) => <View key={x.key} style={{ flex: x.s.amount, backgroundColor: x.color }} />) : null}
        </View>
        {slices.map((x) => (
          <Pressable key={x.key} accessibilityRole="button" accessibilityLabel={`${x.label}: ${formatCode(x.s.amount, r.currency, locale)}, ${pct(x.s.amount)} percent, ${x.s.count} invoices. Show them`} onPress={() => open(x.filter)} style={({ pressed }) => [styles.slice, { opacity: pressed ? 0.7 : 1 }]}>
            <View style={[styles.mark, { backgroundColor: x.color }]} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">{x.label}</Text>
              <Text variant="caption" color="textMuted">{pct(x.s.amount)}% · {x.key === 'paid' ? `${x.s.count} fully paid` : `${x.s.count} invoice${x.s.count === 1 ? '' : 's'}`}</Text>
            </View>
            <Text variant="bodyStrong" tabular>{formatCode(x.s.amount, r.currency, locale)}</Text>
          </Pressable>
        ))}
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Text variant="heading" style={{ flex: 1 }}>Trend</Text>
          <View style={{ width: 130 }}>
            <Segmented value={chartMode} onChange={setChartMode} options={[{ value: 'bar', label: 'Bars' }, { value: 'line', label: 'Line' }]} />
          </View>
        </View>
        <Text variant="caption" color="textMuted">Invoiced per {r.trendStep}, by issue date</Text>
        <TrendChart buckets={r.trend} step={r.trendStep} currency={r.currency} locale={locale} mode={chartMode} />
      </View>

      <RankList title="Clients by revenue" rows={r.clients} total={r.total} currency={r.currency} locale={locale} unit="invoice" />
      <RankList title="Items by revenue" rows={r.items} total={r.items.reduce((a, b) => a + b.amount, 0)} currency={r.currency} locale={locale} unit="line" note="Line amounts before document discount and tax" />
    </View>
  );
}

function RankList({ title, rows, total, currency, locale, unit, note }: { title: string; rows: Ranked[]; total: number; currency: string; locale: string; unit: string; note?: string }) {
  const { colors } = useTheme();
  if (!rows.length) return null;
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text variant="heading">{title}</Text>
      {note ? <Text variant="caption" color="textMuted">{note}</Text> : null}
      {rows.slice(0, 8).map((x) => {
        const share = total ? Math.round((x.amount / total) * 100) : 0;
        return (
          <View key={x.key} style={{ gap: 6 }} accessible accessibilityLabel={`${x.label}: ${formatCode(x.amount, currency, locale)}, ${share} percent`}>
            <View style={{ flexDirection: 'row', gap: space.md }}>
              <Text variant="callout" numberOfLines={1} style={{ flex: 1 }}>{x.label}</Text>
              <Text variant="callout" tabular>{formatCode(x.amount, currency, locale)}</Text>
            </View>
            <View style={[styles.track, { backgroundColor: colors.border }]}>
              <View style={{ width: `${Math.max(share, 1)}%`, backgroundColor: colors.primary, borderRadius: 4 }} />
            </View>
            <Text variant="caption" color="textMuted">{share}% · {x.count} {unit}{x.count === 1 ? '' : 's'}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  bar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 },
  slice: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  mark: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  track: { height: 6, borderRadius: 4, overflow: 'hidden', flexDirection: 'row' },
});
