import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { DocumentRow } from '@/components/document-row';
import { Icon } from '@/components/icon';
import { HeaderAction, PageHeader } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { FilterChips, Segmented } from '@/components/segmented';
import { EmptyState, LoadingState } from '@/components/states';
import { Text } from '@/components/text';
import { listDocuments, matchesFilter, type DocumentFilter, type DocumentType } from '@/features/documents/repo';
import { useCreateDocument } from '@/hooks/use-create-document';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { fonts, radius, space } from '@/theme/tokens';

const QUOTE_FILTERS: DocumentFilter[] = ['all', 'draft', 'open', 'accepted', 'closed'];
const INVOICE_FILTERS: DocumentFilter[] = ['all', 'draft', 'open', 'overdue', 'paid'];
const LABEL: Record<DocumentFilter, string> = { all: 'All', draft: 'Drafts', open: 'Open', overdue: 'Overdue', paid: 'Paid', accepted: 'Accepted', closed: 'Closed' };

export default function Documents() {
  const params = useLocalSearchParams<{ tab?: DocumentType; filter?: DocumentFilter; currency?: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const { colors } = useTheme();
  const [tab, setTab] = useState<DocumentType>(params.tab ?? 'invoice');
  const [filter, setFilter] = useState<DocumentFilter>(params.filter ?? 'all');
  const [currency, setCurrency] = useState<string>(params.currency ?? 'all');
  const [query, setQuery] = useState('');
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
    return all.filter((d) => (currency === 'all' || d.currency === currency) && (!s || [d.number, d.customer_name, d.title].some((v) => v?.toLowerCase().includes(s))));
  }, [all, query, currency]);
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
      <FilterChips value={filter} onChange={setFilter} options={filters.map((f) => ({ value: f, label: LABEL[f], count: q.data ? searched.filter((d) => matchesFilter(d, f, today)).length : undefined }))} />
      {currencies.length > 1 ? (
        <FilterChips value={currency} onChange={setCurrency} options={[{ value: 'all', label: 'All currencies' }, ...currencies.map((c) => ({ value: c, label: c }))]} />
      ) : null}
      {q.loading ? (
        <LoadingState />
      ) : shown.length ? (
        <View>{shown.map((d) => <DocumentRow key={d.id} doc={d} today={today} />)}</View>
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

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, borderRadius: radius.md, borderWidth: 1, minHeight: 50 },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 17, paddingVertical: space.sm },
});
