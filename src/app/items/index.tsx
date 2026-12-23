import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { HeaderAction, InfoNote, LedgerRow, ListGroup, PageHeader } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { EmptyState } from '@/components/states';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { FREE_CATALOG_LIMIT } from '@/features/billing/plans';
import { useProFeature } from '@/features/billing/use-pro-feature';
import { countCatalog, lineFromCatalog, listCatalog, type CatalogItem } from '@/features/catalog/repo';
import { addItem } from '@/features/documents/repo';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { haptic } from '@/lib/haptics';
import { formatCode } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

/** Saved items and services. With documentId, a tap adds the item to that draft. */
export default function Items() {
  const { documentId, currency } = useLocalSearchParams<{ documentId?: string; currency?: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const pro = useProFeature('catalog');
  const [search, setSearch] = useState('');
  const list = useLiveQuery(() => listCatalog(db, ws.id, search), ['catalog_items'], [db, ws.id, search]);
  const count = useLiveQuery(() => countCatalog(db, ws.id), ['catalog_items'], [db, ws.id]);
  const items = list.data ?? [];
  const full = !pro.allowed && (count.data ?? 0) >= FREE_CATALOG_LIMIT;

  const add = () => (full ? pro.upgrade() : router.push('/items/edit'));
  const [pick] = useAction(async (item: CatalogItem) => {
    if (!documentId) return router.push({ pathname: '/items/edit', params: { id: item.id } });
    const { line, priced } = lineFromCatalog(item, currency ?? ws.currency);
    const lineId = await addItem(db, ws.id, documentId, line, ws.default_tax_rate_bp);
    haptic('success');
    // A different currency has no price to copy: ask for it rather than guess.
    if (!priced) router.replace({ pathname: '/documents/item', params: { documentId, itemId: lineId } });
    else router.back();
  });

  return (
    <Screen footer={documentId ? <Button title="New line instead" variant="link" fullWidth onPress={() => router.replace({ pathname: '/documents/item', params: { documentId } })} /> : undefined}>
      <Stack.Screen options={{ headerRight: () => <HeaderAction label="Add" onPress={add} /> }} />
      <PageHeader title={documentId ? 'Add from your items' : 'Items & services'} subtitle={documentId ? 'Tap an item to add it as a line.' : 'Save what you sell once, add it to any quote or invoice in one tap.'} />
      <TextField label="Search" value={search} onChangeText={setSearch} placeholder="Name or details" autoCapitalize="none" />
      {items.length ? (
        <ListGroup>
          {items.map((i, k) => (
            <LedgerRow
              key={i.id}
              title={i.name}
              meta={[i.details, i.unit ? `per ${i.unit}` : null].filter(Boolean).join(' · ') || null}
              value={formatCode(i.unit_price_minor, i.currency, ws.locale)}
              valueMeta={documentId && currency && i.currency !== currency ? `${i.currency} · price not copied` : undefined}
              onPress={() => pick(i)}
              chevron={!documentId}
              divider={k < items.length - 1}
            />
          ))}
        </ListGroup>
      ) : list.data ? (
        search ? <Text variant="callout" color="textMuted">No items match “{search}”.</Text> : <EmptyState icon="pricetags-outline" title="No saved items yet" message="Add the services and products you sell, with your price and what they cost you." action="Add an item" onAction={add} />
      ) : null}
      <View style={{ gap: space.xs }}>
        {!pro.allowed ? <InfoNote>{`${count.data ?? 0} of ${FREE_CATALOG_LIMIT} saved items on Free. Pro keeps as many as you need.`}</InfoNote> : null}
      </View>
    </Screen>
  );
}
