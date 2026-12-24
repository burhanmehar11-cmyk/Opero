import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Avatar, HeaderAction, PageHeader } from '@/components/ledger';
import { useOpen } from '@/components/pane';
import { Screen } from '@/components/screen';
import { CustomerDetail } from '@/components/screens/customer-detail';
import { Segmented } from '@/components/segmented';
import { EmptyState, LoadingState } from '@/components/states';
import { Text } from '@/components/text';
import { TwoPane } from '@/components/two-pane';
import { listCustomers } from '@/features/customers/repo';
import { deriveState, listDocuments } from '@/features/documents/repo';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { formatCode } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { fonts, radius, space } from '@/theme/tokens';

export default function CustomersTab() {
  return <TwoPane kind="customers" list={<Customers />} detail={(id) => <CustomerDetail id={id} />} emptyIcon="person-outline" emptyTitle="Choose a customer" />;
}

function Customers() {
  const open = useOpen();
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const [view, setView] = useState<'active' | 'archived'>('active');
  const list = useLiveQuery(
    async () => {
      const [customers, invoices] = await Promise.all([
        listCustomers(db, ws.id, { search: q, archivedOnly: view === 'archived' }),
        listDocuments(db, ws.id, { type: 'invoice', filter: 'open', today }),
      ]);
      const due = new Map<string, Map<string, { amount: number; overdue: boolean }>>();
      for (const d of invoices) {
        if (!d.customer_id) continue;
        const s = deriveState(d, today);
        const byCur = due.get(d.customer_id) ?? new Map();
        const cur = byCur.get(d.currency) ?? { amount: 0, overdue: false };
        cur.amount += s.balance;
        cur.overdue ||= s.isOverdue;
        byCur.set(d.currency, cur);
        due.set(d.customer_id, byCur);
      }
      return { customers, due };
    },
    ['customers', 'documents', 'payment_records'],
    [db, ws.id, q, view, today],
  );

  return (
    <Screen topInset>
      <PageHeader title="Customers" right={<HeaderAction label="Add" onPress={() => router.push('/customers/edit')} />} />
      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
        <Icon name="search" size={18} color="textMuted" />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search name, company, email or phone"
          placeholderTextColor={colors.textMuted}
          style={[styles.searchInput, { color: colors.text }]}
          accessibilityLabel="Search customers"
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
        />
      </View>
      <Segmented value={view} onChange={setView} options={[{ value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }]} />
      {list.loading ? (
        <LoadingState />
      ) : !list.data?.customers.length ? (
        q ? (
          <EmptyState icon="search-outline" title="No matches" message={`No customer matches “${q}”.`} />
        ) : view === 'archived' ? (
          <EmptyState icon="archive-outline" title="No archived customers" message="Archived customers keep their history but stay out of your way." />
        ) : (
          <EmptyState icon="people-outline" title="No customers yet" message="Add one by hand, or say “Add Sarah Malik from Acme Studio” in Capture. Contact details are optional." action="Add customer" onAction={() => router.push('/customers/edit')} />
        )
      ) : (
        <View>
          {list.data.customers.map((c) => {
            const owed = list.data!.due.get(c.id);
            const sub = [c.company, c.email ?? c.phone].filter(Boolean).join(' · ');
            return (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                accessibilityLabel={[c.name, sub, owed ? `owes ${[...owed].map(([cur, v]) => formatCode(v.amount, cur, ws.locale)).join(' and ')}` : null].filter(Boolean).join(', ')}
                onPress={() => open(`/customers/${c.id}`)}
                style={({ pressed }) => [styles.row, { borderBottomColor: colors.border }, pressed && { opacity: 0.6 }]}
              >
                <Avatar name={c.name} size={40} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>{c.name}</Text>
                  {sub ? <Text variant="callout" color="textMuted" numberOfLines={1}>{sub}</Text> : null}
                </View>
                {owed ? (
                  <View style={{ alignItems: 'flex-end' }}>
                    {[...owed].map(([cur, v]) => (
                      <Text key={cur} variant="callout" color={v.overdue ? 'danger' : 'text'} tabular style={{ fontWeight: '600' }}>{formatCode(v.amount, cur, ws.locale)}</Text>
                    ))}
                    <Text variant="caption" color="textMuted">due</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
          <Text variant="caption" color="textMuted" style={{ marginTop: space.md }}>
            {list.data.customers.length} {view === 'archived' ? 'archived' : 'active'} {list.data.customers.length === 1 ? 'customer' : 'customers'}
          </Text>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, borderRadius: radius.md, borderWidth: 1, minHeight: 50 },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 17, paddingVertical: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth, minHeight: 64 },
});
