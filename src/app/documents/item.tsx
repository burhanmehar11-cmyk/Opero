import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Switch, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { HeaderAction, PageHeader } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { addItem, removeItem, updateItem, type DocumentItem } from '@/features/documents/repo';
import { marginFromCostAndPrice } from '@/features/tools/calculators';
import { FREE_CATALOG_LIMIT } from '@/features/billing/plans';
import { useProFeature } from '@/features/billing/use-pro-feature';
import { countCatalog, saveCatalogItem } from '@/features/catalog/repo';
import { useTheme } from '@/theme/theme-provider';
import { useAction } from '@/hooks/use-action';
import { confirm } from '@/lib/confirm';
import { discountOn, formatMoney, formatQuantity, formatRateBp, lineAmount, minorToMajorString, parseMoneyInput, parseQuantityInput, parseRateInput, type DiscountType } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

export default function ItemEditor() {
  const { documentId, itemId } = useLocalSearchParams<{ documentId: string; itemId?: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const { colors } = useTheme();
  const [currency, setCurrency] = useState(ws.currency);
  const [description, setDescription] = useState('');
  const [qty, setQty] = useState('1');
  const [price, setPrice] = useState('');
  const [cost, setCost] = useState('');
  const [unit, setUnit] = useState('');
  const [discType, setDiscType] = useState<DiscountType>('none');
  const [disc, setDisc] = useState('');
  const [tax, setTax] = useState(ws.default_tax_rate_bp ? formatRateBp(ws.default_tax_rate_bp).replace('%', '') : '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [remember, setRemember] = useState(false);
  const catalogPro = useProFeature('catalog');

  useEffect(() => {
    db.get<{ currency: string }>('SELECT currency FROM documents WHERE id = ?', [documentId]).then((d) => d && setCurrency(d.currency));
    if (!itemId) return;
    db.get<DocumentItem>('SELECT * FROM document_items WHERE id = ?', [itemId]).then((it) => {
      if (!it) return;
      db.get<{ currency: string }>('SELECT currency FROM documents WHERE id = ?', [it.document_id]).then((d) => {
        const cur = d?.currency ?? ws.currency;
        setDescription(it.description);
        setQty(formatQuantity(it.quantity_milli));
        setPrice(minorToMajorString(it.unit_price_minor, cur));
        setTax(it.tax_rate_bp ? formatRateBp(it.tax_rate_bp).replace('%', '') : '');
        setCost(it.cost_minor === null ? '' : minorToMajorString(it.cost_minor, cur));
        setUnit(it.unit ?? '');
        setDiscType(it.discount_type);
        setDisc(it.discount_type === 'percent' ? formatRateBp(it.discount_value).replace('%', '') : it.discount_type === 'amount' ? minorToMajorString(it.discount_value, cur) : '');
      });
    });
  }, [db, documentId, itemId, ws.currency]);

  const q = parseQuantityInput(qty);
  const p = price.trim() ? parseMoneyInput(price, currency) : null;
  const gross = q !== null && p !== null ? lineAmount(q, p) : null;
  const dv = discType === 'none' || !disc.trim() ? 0 : discType === 'percent' ? parseRateInput(disc) : parseMoneyInput(disc, currency);
  const lineDiscount = gross !== null && dv !== null ? discountOn(gross, discType, dv) : 0;
  const preview = gross !== null ? gross - lineDiscount : null;
  const c = cost.trim() ? parseMoneyInput(cost, currency) : null;
  const lineCost = q !== null && c !== null && c >= 0 ? lineAmount(q, c) : null;
  const lineProfit = preview !== null && lineCost !== null ? marginFromCostAndPrice(lineCost, preview) : null;

  const [save, saving] = useAction(async () => {
    const next: Record<string, string> = {};
    if (!description.trim()) next.description = 'Describe the item';
    if (q === null || q <= 0) next.qty = 'Up to 3 decimals, more than 0';
    if (p === null || p < 0) next.price = 'Enter a price';
    const t = tax.trim() ? parseRateInput(tax) : 0;
    if (t === null) next.tax = '0–100';
    if (cost.trim() && (c === null || c < 0)) next.cost = 'Enter what one unit costs you, or leave it empty';
    if (dv === null || dv < 0) next.discount = discType === 'percent' ? 'Enter 0–100' : 'Enter a valid amount';
    setErrors(next);
    if (Object.keys(next).length) return;
    const input = { description, quantity_milli: q!, unit_price_minor: p!, tax_rate_bp: t!, cost_minor: cost.trim() ? c : null, unit, discount_type: dv ? discType : ('none' as const), discount_value: dv ?? 0 };
    if (itemId) await updateItem(db, ws.id, itemId, input);
    else await addItem(db, ws.id, documentId, input, ws.default_tax_rate_bp);
    if (remember) {
      if (!catalogPro.allowed && (await countCatalog(db, ws.id)) >= FREE_CATALOG_LIMIT) return catalogPro.upgrade();
      const [name, ...rest] = description.trim().split('\n');
      await saveCatalogItem(db, ws.id, { name: name!, details: rest.join('\n'), unit, currency, unit_price_minor: p!, tax_rate_bp: t!, cost_minor: cost.trim() ? c : null });
    }
    router.back();
  });

  const [remove] = useAction(async () => {
    if (!itemId) return;
    if (!(await confirm({ title: 'Remove this line?', confirmLabel: 'Remove', destructive: true }))) return;
    await removeItem(db, ws.id, itemId);
    router.back();
  });

  return (
    <Screen footer={
      <>
        <Button title={itemId ? 'Save line' : 'Add line'} size="lg" fullWidth loading={saving} onPress={save} />
        {itemId ? <Button title="Remove line" variant="ghost" fullWidth onPress={remove} /> : null}
      </>
    }>
      <Stack.Screen options={{ headerLeft: () => <HeaderAction label="Cancel" onPress={() => router.back()} /> }} />
      <PageHeader title={itemId ? 'Edit line item' : 'New line item'} />
      <TextField label="Description" value={description} onChangeText={setDescription} multiline autoFocus={!itemId} error={errors.description} placeholder="e.g. Website design — 5 pages" />
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}><TextField label="Quantity" value={qty} onChangeText={setQty} keyboardType="decimal-pad" error={errors.qty} /></View>
        <View style={{ flex: 1 }}><TextField label="Unit" optional value={unit} onChangeText={setUnit} placeholder="hour, kg, m²" autoCapitalize="none" /></View>
      </View>
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1.4 }}><TextField label={`Unit price (${currency})`} value={price} onChangeText={setPrice} keyboardType="decimal-pad" error={errors.price} placeholder="0.00" /></View>
        <View style={{ flex: 1 }}><TextField label="Tax %" optional value={tax} onChangeText={setTax} keyboardType="decimal-pad" error={errors.tax} /></View>
      </View>
      <View style={{ gap: space.sm }}>
        <Text variant="subheading">Discount on this line</Text>
        <Segmented value={discType} onChange={(v) => { setDiscType(v); setDisc(''); }} options={[{ value: 'none', label: 'None' }, { value: 'percent', label: '%' }, { value: 'amount', label: currency }]} />
        {discType !== 'none' ? (
          <TextField label={discType === 'percent' ? 'Discount %' : `Discount (${currency})`} value={disc} onChangeText={setDisc} keyboardType="decimal-pad" error={errors.discount} hint="Taken off this line before tax" />
        ) : null}
      </View>
      <TextField
        label={`Your cost per unit (${currency})`}
        optional
        value={cost}
        onChangeText={setCost}
        keyboardType="decimal-pad"
        error={errors.cost}
        placeholder="0.00"
        hint="Private — never shown to the customer. Used to show your profit."
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">Save to my items</Text>
          <Text variant="caption" color="textMuted">Reuse this line and price on other documents.</Text>
        </View>
        <Switch value={remember} onValueChange={setRemember} trackColor={{ true: colors.primary, false: colors.borderStrong }} accessibilityLabel="Save to my items" />
      </View>
      <Card style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text variant="callout" color="textMuted">{lineDiscount ? `After −${formatMoney(lineDiscount, currency, ws.locale)} discount` : 'Line amount (before tax)'}</Text>
          <Text variant="heading" tabular>{preview !== null ? formatMoney(preview, currency, ws.locale) : '—'}</Text>
        </View>
        {lineProfit ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }} accessible accessibilityLabel={`Profit on this line: ${formatMoney(lineProfit.profitMinor, currency, ws.locale)}`}>
            <Text variant="callout" color="textMuted">
              {lineProfit.profitMinor < 0 ? 'Loss on this line' : 'Profit on this line'}
              {lineProfit.marginBp !== null ? ` · ${formatRateBp(lineProfit.marginBp)}` : ''}
            </Text>
            <Text variant="bodyStrong" color={lineProfit.profitMinor < 0 ? 'danger' : 'success'} tabular>{formatMoney(lineProfit.profitMinor, currency, ws.locale)}</Text>
          </View>
        ) : null}
      </Card>
    </Screen>
  );
}
