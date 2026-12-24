import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { DocumentRow } from '@/components/document-row';
import { Icon } from '@/components/icon';
import { HeaderAction, PageHeader } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { DocumentScreen } from '@/components/screens/document-detail';
import { FilterChips, Segmented } from '@/components/segmented';
import { EmptyState, LoadingState } from '@/components/states';
import { Text } from '@/components/text';
import { TwoPane } from '@/components/two-pane';
import { invoiceOverview } from '@/features/documents/overview';
import { ALL_PERIODS, inRange, PERIOD_LABEL, periodRange, type PeriodKind } from '@/features/reports/repo';
import { SelectPill } from '@/components/select-pill';
import { formatLocalDate } from '@/lib/dates';
import { formatAmount } from '@/lib/money';
import { listDocuments, matchesFilter, type DocumentFilter, type DocumentType } from '@/features/documents/repo';
import { useCreateDocument } from '@/hooks/use-create-document';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { fonts, radius, space } from '@/theme/tokens';

const QUOTE_FILTERS: DocumentFilter[] = ['all', 'open', 'accepted', 'expired', 'closed', 'draft'];
const INVOICE_FILTERS: DocumentFilter[] = ['all', 'open', 'partial', 'overdue', 'paid', 'draft'];
const LABEL: Record<DocumentFilter, string> = { all: 'All', draft: 'Drafts', open: 'Open', partial: 'Partially paid', expired: 'Expired', overdue: 'Overdue', paid: 'Paid', accepted: 'Accepted', closed: 'Closed' };

export default function DocumentsTab() {
  return <TwoPane kind="documents" list={<Documents />} detail={(id) => <DocumentScreen id={id} />} emptyIcon="document-text-outline" emptyTitle="Choose a quote or invoice" />;
}

function Documents() {
  const params = useLocalSearchParams<{ tab?: DocumentType; filter?: DocumentFilter; currency?: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const { colors } = useTheme();
  const [tab, setTab] = useState<DocumentType>(params.tab ?? 'invoice');
  const [filter, setFilter] = useState<DocumentFilter>(params.filter ?? 'all');
  const [currency, setCurrency] = useState<string>(params.currency ?? 'all');
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState<PeriodKind>('all');
  const { from, to } = periodRange(period, today);
  const [createDoc, creating] = useCreateDocument();

  // Deep links (e.g. tapping a total on Today) set tab, filter and currency.
  const paramsKey = `${params.tab ?? ''}|${params.filter ?? ''}|${params.currency ?? ''}`;
  const [seenParams, setSeenParams] = useState(paramsKey);
  if (paramsKey !== seenParams) {
    setSeenParams(paramsKey);
    if (params.tab) setTab(params.tab);
    if (params.filter) setFilter(params.filter);
    setCurrency(params.currency ?? 'all');
  }

  const q = useLiveQuery(() => listDocuments(db, ws.id, { type: tab, today }), ['documents', 'payment_records', 'customers'], [db, ws.id, tab, today]);
  const all = useMemo(() => q.data ?? [], [q.data]);
  const currencies = useMemo(() => [...new Set(all.map((d) => d.currency))].sort(), [all]);
  const searched = useMemo(() => {
    const s = query.trim().toLowerCase();
    return all.filter((d) => (currency === 'all' || d.currency === currency) && inRange(d.issue_date, { from, to }) && (!s || [d.number, d.customer_name, d.title].some((v) => v?.toLowerCase().includes(s))));
  }, [all, query, currency, from, to]);
  const overviewCurrency = currency !== 'all' ? currency : currencies.length === 1 ? currencies[0]! : null;
  const overview = tab === 'invoice' && overviewCurrency ? invoiceOverview(searched, overviewCurrency, today) : null;
  const shown = searched.filter((d) => matchesFilter(d, filter, today));
  const filters = tab === 'quote' ? QUOTE_FILTERS : INVOICE_FILTERS;
  const noun = tab === 'quote' ? 'quote' : 'invoice';

  return (
    <Screen topInset>
      <PageHeader title="Documents" right={<HeaderAction label={creating ? '…' : `New ${noun}`} onPress={() => createDoc(tab)} />} />
      <Segmented value={tab} onChange={(v) => { setTab(v); setFilter('all'); }} options={[{ value: 'invoice', label: 'Invoices' }, { value: 'quote', label: 'Quotes' }]} />
      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
        <Icon name="search" size={18} color="textMuted" />
        <TextInput value={query} onChangeText={setQuery} placeholder="Customer, number or description" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text }]} accessibilityLabel={`Search ${noun}s`} autoCorrect={false} clearButtonMode="while-editing" />
      </View>
      {tab === 'invoice' && all.length ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="subheading" color="textMuted">Overview</Text>
          <SelectPill title="Overview" value={period} options={ALL_PERIODS.map((p) => ({ value: p, label: PERIOD_LABEL[p] }))} onChange={setPeriod} />
        </View>
      ) : null}
      {overview ? (
        <View style={styles.overview} accessibilityRole="summary">
          <Stat label="Paid" value={formatAmount(overview.paid, overviewCurrency!, ws.locale)} currency={overviewCurrency!} tone="success" onPress={() => setFilter('paid')} />
          <Stat label="Unpaid" value={formatAmount(overview.unpaid, overviewCurrency!, ws.locale)} currency={overviewCurrency!} tone="info" onPress={() => setFilter('open')} />
          <Stat label="Overdue" value={formatAmount(overview.overdue, overviewCurrency!, ws.locale)} currency={overviewCurrency!} tone="danger" onPress={() => setFilter('overdue')} />
        </View>
      ) : null}
      {tab === 'quote' && all.length ? <SelectPill title="Period" value={period} options={ALL_PERIODS.map((p) => ({ value: p, label: PERIOD_LABEL[p] }))} onChange={setPeriod} /> : null}
      <FilterChips value={filter} onChange={setFilter} options={filters.map((f) => ({ value: f, label: LABEL[f], count: q.data ? searched.filter((d) => matchesFilter(d, f, today)).length : undefined }))} />
      {currencies.length > 1 ? (
        <FilterChips value={currency} onChange={setCurrency} options={[{ value: 'all', label: 'All currencies' }, ...currencies.map((c) => ({ value: c, label: c }))]} />
      ) : null}
      {q.loading ? (
        <LoadingState />
      ) : shown.length ? (
        <View>
          {shown.map((d, i) => {
            const group = (x: typeof d) => (x.status === 'draft' ? 'draft' : x.issue_date.slice(0, 7));
            const month = group(d);
            const header = i === 0 || group(shown[i - 1]!) !== month;
            return (
              <View key={d.id}>
                {header ? <Text variant="caption" color="textMuted" accessibilityRole="header" style={{ paddingTop: i ? space.lg : 0, paddingBottom: space.xs }}>{month === 'draft' ? 'DRAFTS' : formatLocalDate(`${month}-01`, ws.locale, { month: 'long', year: 'numeric' }).toUpperCase()}</Text> : null}
                <DocumentRow doc={d} today={today} />
              </View>
            );
          })}
        </View>
      ) : all.length === 0 ? (
        <EmptyState icon={tab === 'quote' ? 'document-text-outline' : 'receipt-outline'} title={`No ${noun}s yet`} message={`Create one by hand, or capture “${tab === 'quote' ? 'Quote' : 'Invoice'} Sarah Malik USD 750 for brand identity design”.`} action={`New ${noun}`} onAction={() => createDoc(tab)} />
      ) : (
        <View style={{ gap: space.sm, paddingVertical: space.xl }}>
          <Text variant="heading" align="center">No matching {noun}s</Text>
          <Text variant="callout" color="textMuted" align="center">Try another filter{query ? ' or search' : ''}.</Text>
        </View>
      )}
    </Screen>
  );
}

function Stat({ label, value, currency, tone, onPress }: { label: string; value: string; currency: string; tone: 'success' | 'info' | 'danger'; onPress: () => void }) {
  const { colors } = useTheme();
  const soft = { success: colors.successSoft, info: colors.infoSoft, danger: colors.dangerSoft }[tone];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${currency} ${value}. Show ${label.toLowerCase()} invoices`} onPress={onPress} style={({ pressed }) => [styles.stat, { backgroundColor: soft, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
      <Text variant="caption" color="textMuted">{label} · {currency}</Text>
      <Text variant="subheading" color={tone} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} tabular>{value}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overview: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, borderRadius: radius.md, paddingVertical: space.md, paddingHorizontal: space.sm, alignItems: 'center', gap: 2 },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, borderRadius: radius.md, borderWidth: 1, minHeight: 50 },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 17, paddingVertical: space.sm },
});
