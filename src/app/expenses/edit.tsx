import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Image, View } from 'react-native';

import { Button } from '@/components/button';
import { DateField } from '@/components/date-time-field';
import { HeaderAction, PageHeader, TextLink } from '@/components/ledger';
import { SelectField } from '@/components/option-sheet';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { ProGate } from '@/components/pro-lock';
import { listCustomers } from '@/features/customers/repo';
import { createExpense, deleteExpense, EXPENSE_CATEGORIES, getExpense, updateExpense, type ExpenseCategory } from '@/features/expenses/repo';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { confirm } from '@/lib/confirm';
import { isAppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import { currencyOptions } from '@/lib/locale';
import { minorToMajorString, parseMoneyInput } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { radius, space } from '@/theme/tokens';

export default function ExpenseEditor() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  // Saved expenses stay editable on any plan; adding new ones is Pro (when limits are on).
  return id ? <ExpenseEditorScreen /> : <ProGate feature="expenses"><ExpenseEditorScreen /></ProGate>;
}

function ExpenseEditorScreen() {
  const { id, customerId } = useLocalSearchParams<{ id?: string; customerId?: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const [formId] = useState(() => id ?? newId());
  const customers = useLiveQuery(() => listCustomers(db, ws.id), ['customers'], [db, ws.id]);
  const [f, setF] = useState({
    amount: '', tax: '', currency: ws.currency, spent_on: today, category: null as ExpenseCategory | null,
    vendor: '', notes: '', customer_id: (customerId || null) as string | null, receipt_uri: null as string | null,
  });
  const [loaded, setLoaded] = useState(!id);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    if (!id) return;
    getExpense(db, ws.id, id).then((e) => {
      if (e) {
        setF({
          amount: minorToMajorString(e.amount_minor, e.currency), tax: e.tax_minor ? minorToMajorString(e.tax_minor, e.currency) : '',
          currency: e.currency, spent_on: e.spent_on, category: e.category as ExpenseCategory, vendor: e.vendor ?? '', notes: e.notes ?? '',
          customer_id: e.customer_id, receipt_uri: e.receipt_uri,
        });
      }
      setLoaded(true);
    });
  }, [db, ws.id, id]);

  const currencies = useMemo(() => currencyOptions(f.currency), [f.currency]);

  const [pickReceipt] = useAction(async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (r.canceled || !r.assets[0]) return;
    const dir = new Directory(Paths.document, 'receipts');
    if (!dir.exists) dir.create();
    const dest = new File(dir, `receipt-${formId}-${Date.now()}.jpg`);
    new File(r.assets[0].uri).copy(dest);
    set('receipt_uri')(dest.uri);
  }, `Couldn't attach the photo`);

  const [save, saving] = useAction(async () => {
    const e: Record<string, string> = {};
    const amount = parseMoneyInput(f.amount, f.currency);
    const tax = f.tax.trim() ? parseMoneyInput(f.tax, f.currency) : 0;
    if (amount === null || amount <= 0) e.amount = 'Enter the amount you paid';
    if (tax === null) e.tax = 'Enter a valid amount';
    if (!f.category) e.category = 'Choose a category';
    setErrors(e);
    if (Object.keys(e).length || amount === null || tax === null || !f.category) return;
    const input = { spent_on: f.spent_on, amount_minor: amount, tax_minor: tax, currency: f.currency, category: f.category, vendor: f.vendor, notes: f.notes, customer_id: f.customer_id, receipt_uri: f.receipt_uri };
    try {
      if (id) await updateExpense(db, ws.id, id, input);
      else await createExpense(db, ws.id, input, { id: formId });
      router.back();
    } catch (err) {
      if (isAppError(err) && err.code === 'validation') {
        const field = typeof err.details?.field === 'string' ? err.details.field : 'amount';
        return setErrors({ [field === 'tax_minor' ? 'tax' : field === 'amount_minor' ? 'amount' : field]: err.message });
      }
      throw err;
    }
  });

  const [remove] = useAction(async () => {
    if (!id || !(await confirm({ title: 'Delete this expense?', message: "This can't be undone.", confirmLabel: 'Delete', destructive: true }))) return;
    await deleteExpense(db, ws.id, id);
    router.back();
  });

  if (!loaded) return null;
  return (
    <Screen footer={<Button title={id ? 'Save expense' : 'Add expense'} size="lg" fullWidth loading={saving} onPress={save} />}>
      <Stack.Screen options={{ headerLeft: () => <HeaderAction label="Cancel" onPress={() => router.back()} /> }} />
      <PageHeader title={id ? 'Expense' : 'New expense'} />
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 3 }}><TextField label="Amount paid" value={f.amount} onChangeText={set('amount')} keyboardType="decimal-pad" error={errors.amount} hint="Including tax" /></View>
        <View style={{ flex: 2 }}><SelectField label="Currency" value={f.currency} options={currencies} onChange={set('currency')} searchable /></View>
      </View>
      <SelectField label="Category" value={f.category} placeholder="Choose a category" options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))} onChange={set('category')} hint={errors.category} />
      <DateField label="Date" value={f.spent_on} onChange={(v) => v && set('spent_on')(v)} timezone={ws.timezone} locale={ws.locale} />
      <TextField label="Paid to" optional value={f.vendor} onChangeText={set('vendor')} placeholder="e.g. Adobe, Shell, Screwfix" />
      <TextField label="Tax included" optional value={f.tax} onChangeText={set('tax')} keyboardType="decimal-pad" error={errors.tax} hint="Only if it’s printed on the receipt — Opero never estimates tax" />
      <SelectField label="For customer" value={f.customer_id ?? ''} options={[{ value: '', label: 'Not linked' }, ...(customers.data ?? []).map((c) => ({ value: c.id, label: c.name }))]} onChange={(v) => set('customer_id')(v || null)} searchable hint="Link job costs to see profit per customer" />
      <TextField label="Notes" optional value={f.notes} onChangeText={set('notes')} multiline />
      <View style={{ gap: space.sm }}>
        <Text variant="subheading">Receipt</Text>
        {f.receipt_uri ? <Image source={{ uri: f.receipt_uri }} style={{ width: '100%', height: 220, borderRadius: radius.lg }} resizeMode="contain" accessibilityLabel="Receipt photo" /> : null}
        <TextLink label={f.receipt_uri ? 'Replace photo' : '+ Attach a photo'} onPress={pickReceipt} />
        {f.receipt_uri ? <TextLink label="Remove photo" onPress={() => set('receipt_uri')(null)} /> : null}
      </View>
      {id ? <Button title="Delete expense" variant="link" fullWidth onPress={remove} /> : null}
    </Screen>
  );
}
