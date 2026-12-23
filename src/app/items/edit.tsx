import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { HeaderAction, PageHeader } from '@/components/ledger';
import { SelectField } from '@/components/option-sheet';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { archiveCatalogItem, getCatalogItem, saveCatalogItem } from '@/features/catalog/repo';
import { useAction } from '@/hooks/use-action';
import { confirm } from '@/lib/confirm';
import { isAppError } from '@/lib/errors';
import { currencyOptions } from '@/lib/locale';
import { formatRateBp, minorToMajorString, parseMoneyInput, parseRateInput } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

export default function ItemEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const [f, setF] = useState({ name: '', details: '', unit: '', currency: ws.currency, price: '', cost: '', tax: ws.default_tax_rate_bp ? formatRateBp(ws.default_tax_rate_bp).replace('%', '') : '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  const currencies = useMemo(() => currencyOptions(f.currency), [f.currency]);

  useEffect(() => {
    if (!id) return;
    getCatalogItem(db, ws.id, id).then((i) => {
      if (!i) return;
      setF({ name: i.name, details: i.details ?? '', unit: i.unit ?? '', currency: i.currency, price: minorToMajorString(i.unit_price_minor, i.currency), cost: i.cost_minor === null ? '' : minorToMajorString(i.cost_minor, i.currency), tax: i.tax_rate_bp ? formatRateBp(i.tax_rate_bp).replace('%', '') : '' });
    });
  }, [db, ws.id, id]);

  const [save, saving] = useAction(async () => {
    const e: Record<string, string> = {};
    const price = parseMoneyInput(f.price, f.currency);
    const cost = f.cost.trim() ? parseMoneyInput(f.cost, f.currency) : null;
    const tax = f.tax.trim() ? parseRateInput(f.tax) : 0;
    if (!f.name.trim()) e.name = 'Name the item';
    if (price === null || price < 0) e.price = 'Enter a price';
    if (f.cost.trim() && (cost === null || cost < 0)) e.cost = 'Enter what one unit costs you, or leave it empty';
    if (tax === null) e.tax = '0–100';
    setErrors(e);
    if (Object.keys(e).length) return;
    try {
      await saveCatalogItem(db, ws.id, { name: f.name, details: f.details, unit: f.unit, currency: f.currency, unit_price_minor: price!, tax_rate_bp: tax!, cost_minor: cost }, id);
      router.back();
    } catch (err) {
      if (isAppError(err) && err.code === 'validation') return setErrors({ name: err.message });
      throw err;
    }
  });
  const [archive] = useAction(async () => {
    if (!id || !(await confirm({ title: 'Remove this item?', message: 'Lines already on quotes and invoices stay as they are.', confirmLabel: 'Remove', destructive: true }))) return;
    await archiveCatalogItem(db, ws.id, id);
    router.back();
  });

  return (
    <Screen footer={<><Button title="Save item" size="lg" fullWidth loading={saving} onPress={save} />{id ? <Button title="Remove item" variant="link" fullWidth onPress={archive} /> : null}</>}>
      <Stack.Screen options={{ headerLeft: () => <HeaderAction label="Cancel" onPress={() => router.back()} /> }} />
      <PageHeader title={id ? 'Edit item' : 'New item'} />
      <TextField label="Name" value={f.name} onChangeText={set('name')} error={errors.name} autoFocus={!id} placeholder="e.g. Logo design" />
      <TextField label="Details" optional value={f.details} onChangeText={set('details')} multiline placeholder="Printed under the name on the document" />
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1.4 }}><TextField label={`Price (${f.currency})`} value={f.price} onChangeText={set('price')} keyboardType="decimal-pad" error={errors.price} placeholder="0.00" /></View>
        <View style={{ flex: 1 }}><TextField label="Unit" optional value={f.unit} onChangeText={set('unit')} placeholder="hour" /></View>
      </View>
      <SelectField label="Currency" value={f.currency} options={currencies} onChange={set('currency')} searchable />
      <TextField label="Tax %" optional value={f.tax} onChangeText={set('tax')} keyboardType="decimal-pad" error={errors.tax} />
      <TextField label={`Your cost per unit (${f.currency})`} optional value={f.cost} onChangeText={set('cost')} keyboardType="decimal-pad" error={errors.cost} hint="Private — never shown to the customer. Used to show your profit." />
    </Screen>
  );
}
