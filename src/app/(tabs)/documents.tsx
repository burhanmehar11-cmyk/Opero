import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { DocumentRow } from '@/components/document-row';
import { Group } from '@/components/section';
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
import { space } from '@/theme/tokens';

const QUOTE_FILTERS: DocumentFilter[] = ['all', 'draft', 'open', 'accepted', 'closed'];
const INVOICE_FILTERS: DocumentFilter[] = ['all', 'draft', 'open', 'overdue', 'paid'];
const LABEL: Record<DocumentFilter, string> = { all: 'All', draft: 'Drafts', open: 'Open', overdue: 'Overdue', paid: 'Paid', accepted: 'Accepted', closed: 'Closed' };

export default function Documents() {
  const params = useLocalSearchParams<{ tab?: DocumentType; filter?: DocumentFilter }>();
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const [tab, setTab] = useState<DocumentType>(params.tab ?? 'invoice');
  const [filter, setFilter] = useState<DocumentFilter>(params.filter ?? 'all');
  const [createDoc, creating] = useCreateDocument();

  // Deep links from Today ("Outstanding", "Overdue") switch tab/filter when params change.
  const paramsKey = `${params.tab ?? ''}|${params.filter ?? ''}`;
  const [seenParams, setSeenParams] = useState(paramsKey);
  if (paramsKey !== seenParams) {
    setSeenParams(paramsKey);
    if (params.tab) setTab(params.tab);
    if (params.filter) setFilter(params.filter);
  }

  const q = useLiveQuery(() => listDocuments(db, ws.id, { type: tab, today }), ['documents', 'payment_records', 'customers'], [db, ws.id, tab, today]);
  const filters = tab === 'quote' ? QUOTE_FILTERS : INVOICE_FILTERS;
  const all = q.data ?? [];
  const count = (f: DocumentFilter) => all.filter((d) => matchesFilter(d, f, today)).length;
  const shown = all.filter((d) => matchesFilter(d, filter, today));
  const noun = tab === 'quote' ? 'quote' : 'invoice';

  return (
    <Screen topInset>
      <View style={styles.header}>
        <Text variant="title" accessibilityRole="header" style={{ flex: 1 }}>Documents</Text>
        <Button title={`New ${noun}`} icon="add" size="sm" loading={creating} onPress={() => createDoc(tab)} />
      </View>
      <Segmented value={tab} onChange={(v) => { setTab(v); setFilter('all'); }} options={[{ value: 'invoice', label: 'Invoices' }, { value: 'quote', label: 'Quotes' }]} />
      <FilterChips value={filter} onChange={setFilter} options={filters.map((f) => ({ value: f, label: LABEL[f], count: q.data ? count(f) : undefined }))} />
      {q.loading ? <LoadingState /> : shown.length ? (
        <Group>{shown.map((d) => <DocumentRow key={d.id} doc={d} today={today} />)}</Group>
      ) : (
        <EmptyState
          icon={tab === 'quote' ? 'document-text-outline' : 'receipt-outline'}
          title={filter === 'all' ? `No ${noun}s yet` : `No ${LABEL[filter].toLowerCase()} ${noun}s`}
          message={filter === 'all' ? `Create a ${noun} here, or capture “${tab === 'quote' ? 'Quote' : 'Invoice'} Sarah $750 for branding”.` : undefined}
          action={filter === 'all' ? `New ${noun}` : undefined}
          onAction={() => createDoc(tab)}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
