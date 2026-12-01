import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ListRow } from '@/components/list-row';
import { Group } from '@/components/section';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { EmptyState, LoadingState } from '@/components/states';
import { Text } from '@/components/text';
import { listCustomers } from '@/features/customers/repo';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { fonts, radius, space } from '@/theme/tokens';

export default function Customers() {
  const db = useDb();
  const ws = useWorkspace();
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const [view, setView] = useState<'active' | 'archived'>('active');
  const list = useLiveQuery(
    () => listCustomers(db, ws.id, { search: q, archivedOnly: view === 'archived' }),
    ['customers'],
    [db, ws.id, q, view],
  );

  return (
    <Screen topInset>
      <View style={styles.header}>
        <Text variant="title" accessibilityRole="header" style={{ flex: 1 }}>Customers</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Add customer" onPress={() => router.push('/customers/edit')} style={[styles.add, { backgroundColor: colors.primary }]}>
          <Icon name="add" size={24} color="onPrimary" />
        </Pressable>
      </View>
      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Icon name="search" size={18} color="textSubtle" />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search name, company, email or phone"
          placeholderTextColor={colors.textSubtle}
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
      ) : !list.data?.length ? (
        q ? (
          <EmptyState icon="search-outline" title="No matches" message={`Nothing found for “${q}”.`} />
        ) : view === 'archived' ? (
          <EmptyState icon="archive-outline" title="No archived customers" message="Archived customers keep their history but stay out of your way." />
        ) : (
          <EmptyState icon="people-outline" title="No customers yet" message="Add your first customer, or say “Add Sarah from Acme” in Capture." action="Add customer" onAction={() => router.push('/customers/edit')} />
        )
      ) : (
        <Group footer={`${list.data.length} ${list.data.length === 1 ? 'customer' : 'customers'}`}>
          {list.data.map((c) => (
            <ListRow
              key={c.id}
              title={c.name}
              subtitle={[c.company, c.email ?? c.phone].filter(Boolean).join(' · ') || null}
              onPress={() => router.push(`/customers/${c.id}`)}
            />
          ))}
        </Group>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  add: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, minHeight: 46 },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 16, paddingVertical: space.sm },
});
