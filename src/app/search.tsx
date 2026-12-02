import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ListRow } from '@/components/list-row';
import { SelectField } from '@/components/option-sheet';
import { Group } from '@/components/section';
import { PageHeader } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { FilterChips } from '@/components/segmented';
import { EmptyState } from '@/components/states';
import { listCustomers } from '@/features/customers/repo';
import { searchRecords, type SearchKind } from '@/features/search/repo';
import { useLiveQuery } from '@/hooks/use-live-query';
import { addDaysLocal, formatLocalDate } from '@/lib/dates';
import { useToday } from '@/hooks/use-today';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { fonts, radius, space } from '@/theme/tokens';

type KindFilter = 'all' | SearchKind;
type Range = 'any' | '30' | '90' | '365';

const ICON = { customer: 'person-outline', note: 'document-outline', task: 'checkbox-outline', document: 'document-text-outline' } as const;

export default function Search() {
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<KindFilter>('all');
  const [customerId, setCustomerId] = useState<string>('');
  const [range, setRange] = useState<Range>('any');
  const customers = useLiveQuery(() => listCustomers(db, ws.id, { includeArchived: true }), ['customers'], [db, ws.id]);
  const results = useLiveQuery(
    () => searchRecords(db, ws.id, q, {
      kinds: kind === 'all' ? undefined : [kind],
      customerId: customerId || undefined,
      from: range === 'any' ? undefined : addDaysLocal(today, -Number(range)),
    }),
    ['customers', 'customer_notes', 'tasks', 'documents', 'document_items'],
    [db, ws.id, q, kind, customerId, range, today],
  );

  return (
    <Screen>
      <PageHeader title="Search" />
      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Icon name="search" size={18} color="textSubtle" />
        <TextInput value={q} onChangeText={setQ} autoFocus placeholder="Search notes, customers, tasks, documents" placeholderTextColor={colors.textSubtle} style={[styles.input, { color: colors.text }]} accessibilityLabel="Search" returnKeyType="search" autoCorrect={false} clearButtonMode="while-editing" />
      </View>
      <FilterChips value={kind} onChange={setKind} options={[{ value: 'all', label: 'All' }, { value: 'customer', label: 'Customers' }, { value: 'note', label: 'Notes' }, { value: 'task', label: 'Tasks' }, { value: 'document', label: 'Documents' }]} />
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <SelectField label="Customer" value={customerId} options={[{ value: '', label: 'Any customer' }, ...(customers.data ?? []).map((c) => ({ value: c.id, label: c.name }))]} onChange={setCustomerId} searchable />
        </View>
        <View style={{ flex: 1 }}>
          <SelectField label="Date" value={range} options={[{ value: 'any', label: 'Any time' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }, { value: '365', label: 'Last year' }]} onChange={setRange} />
        </View>
      </View>
      {!q.trim() ? (
        <EmptyState icon="search-outline" title="Search your records" message="Results come straight from your data — nothing is generated or guessed." />
      ) : results.data?.length ? (
        <Group footer={`${results.data.length} result${results.data.length === 1 ? '' : 's'}`}>
          {results.data.map((r) => (
            <ListRow
              key={`${r.kind}-${r.id}`}
              icon={ICON[r.kind]}
              title={r.title}
              subtitle={[r.snippet, r.kind !== 'customer' ? r.customer_name : null, formatLocalDate(r.date.slice(0, 10), ws.locale)].filter(Boolean).join(' · ')}
              onPress={() => router.push((r.kind === 'customer' || r.kind === 'note' ? `/customers/${r.target}` : r.kind === 'task' ? `/tasks/${r.target}` : `/documents/${r.target}`) as never)}
            />
          ))}
        </Group>
      ) : results.data ? (
        <EmptyState icon="file-tray-outline" title="No matches" message={`Nothing found for “${q.trim()}”.`} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, minHeight: 46 },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 16, paddingVertical: space.sm },
});
