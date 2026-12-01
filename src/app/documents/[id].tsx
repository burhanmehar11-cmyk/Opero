import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { DateField } from '@/components/date-time-field';
import { Icon } from '@/components/icon';
import { Divider, ListRow } from '@/components/list-row';
import { SelectField } from '@/components/option-sheet';
import { Group, SectionHeader } from '@/components/section';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Banner, EmptyState, LoadingState } from '@/components/states';
import { StatusPill } from '@/components/status-pill';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { checkLimit, getUsage } from '@/features/billing/plans';
import { getCustomer, listCustomers } from '@/features/customers/repo';
import { sharePdf, previewPdf } from '@/features/documents/pdf';
import {
  businessSnapshot,
  convertQuoteToInvoice,
  customerSnapshot,
  deletePayment,
  deleteDraft,
  deriveState,
  duplicateDocument,
  getDocument,
  issueDocument,
  markAccepted,
  markDeclined,
  markSent,
  moveItem,
  parseSnapshot,
  typeLabel,
  updateDraft,
  voidDocument,
  type CustomerSnapshot,
  type DocumentDetail,
} from '@/features/documents/repo';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { confirm } from '@/lib/confirm';
import { formatLocalDate } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { currencyOptions } from '@/lib/locale';
import { calculateTotals, formatMoney, formatQuantity, formatRateBp, lineAmount, minorToMajorString, parseMoneyInput, parseRateInput, type DiscountType } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { space } from '@/theme/tokens';

export default function DocumentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const q = useLiveQuery(async () => {
    const doc = await getDocument(db, id);
    if (!doc || doc.workspace_id !== ws.id) return null;
    return doc;
  }, ['documents', 'document_items', 'payment_records', 'customers'], [db, id, ws.id]);

  if (q.loading) return <LoadingState />;
  if (!q.data) return <Screen><EmptyState icon="document-outline" title="Document not found" message="It may have been deleted." action="Back" onAction={() => router.back()} /></Screen>;
  return q.data.status === 'draft' ? <DraftEditor doc={q.data} today={today} /> : <IssuedView doc={q.data} today={today} />;
}

// ---------------------------------------------------------------------------
// Draft editor
// ---------------------------------------------------------------------------

function DraftEditor({ doc, today }: { doc: DocumentDetail; today: string }) {
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const { colors } = useTheme();
  const customers = useLiveQuery(() => listCustomers(db, ws.id), ['customers'], [db, ws.id]);
  const [title, setTitle] = useState(doc.title ?? '');
  const [notes, setNotes] = useState(doc.notes ?? '');
  const [instructions, setInstructions] = useState(doc.payment_instructions ?? '');
  const [discountText, setDiscountText] = useState(
    doc.discount_type === 'percent' ? formatRateBp(doc.discount_value).replace('%', '') : doc.discount_type === 'amount' ? minorToMajorString(doc.discount_value, doc.currency) : '',
  );
  const [discountError, setDiscountError] = useState<string | null>(null);

  const [patch] = useAction((p: Parameters<typeof updateDraft>[3]) => updateDraft(db, ws.id, doc.id, p));
  const currencies = useMemo(() => currencyOptions(doc.currency), [doc.currency]);
  const customerOptions = useMemo(() => (customers.data ?? []).map((c) => ({ value: c.id, label: c.name, description: c.company })), [customers.data]);

  const saveDiscount = (type: DiscountType, text: string) => {
    setDiscountError(null);
    if (type === 'none') return patch({ discount_type: 'none', discount_value: 0 });
    if (!text.trim()) return patch({ discount_type: type, discount_value: 0 });
    const v = type === 'percent' ? parseRateInput(text) : parseMoneyInput(text, doc.currency);
    if (v === null || v < 0) return setDiscountError(type === 'percent' ? 'Enter 0–100' : 'Enter a valid amount');
    return patch({ discount_type: type, discount_value: v });
  };

  const [issue, issuing] = useAction(async () => {
    const limit = checkLimit(settings.plan, await getUsage(db, ws.id, ws.timezone), 'issue_document');
    if (!limit.allowed) throw new AppError('limit', limit.reason);
    const noun = typeLabel(doc.type).toLowerCase();
    const ok = await confirm({
      title: `Issue this ${noun}?`,
      message: `It gets the next ${noun} number and its contents are locked. To change it later you can duplicate it, or void and reissue.`,
      confirmLabel: 'Issue',
    });
    if (!ok) return;
    await issueDocument(db, ws, doc.id);
  }, `Couldn't issue`);

  const [preview, previewing] = useAction(async () => {
    const c = doc.customer_id ? await getCustomer(db, doc.customer_id) : null;
    await previewPdf({ doc, business: businessSnapshot(ws), customer: c ? customerSnapshot(c) : null, locale: ws.locale, today });
  }, `Couldn't create PDF`);

  const [remove] = useAction(async () => {
    if (!(await confirm({ title: 'Delete this draft?', message: "This can't be undone.", confirmLabel: 'Delete', destructive: true }))) return;
    await deleteDraft(db, ws.id, doc.id);
    router.back();
  });

  const [move] = useAction((itemId: string, dir: -1 | 1) => moveItem(db, ws.id, itemId, dir));

  const totals = calculateTotals({
    lines: doc.items.map((i) => ({ quantityMilli: i.quantity_milli, unitPriceMinor: i.unit_price_minor, taxRateBp: i.tax_rate_bp })),
    discountType: doc.discount_type,
    discountValue: doc.discount_value,
  });
  const money = (m: number) => formatMoney(m, doc.currency, ws.locale);
  const noun = typeLabel(doc.type);

  return (
    <Screen footer={
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button title="Preview" icon="eye-outline" variant="secondary" loading={previewing} onPress={preview} style={{ flex: 1 }} />
        <Button title={`Issue ${noun.toLowerCase()}`} icon="checkmark-circle-outline" loading={issuing} onPress={issue} style={{ flex: 1.4 }} />
      </View>
    }>
      <Stack.Screen options={{ title: `Draft ${noun.toLowerCase()}` }} />
      <View style={styles.titleRow}>
        <Text variant="title" accessibilityRole="header" style={{ flex: 1 }}>{noun}</Text>
        <StatusPill status="draft" />
      </View>
      {doc.source_quote_number ? <Banner tone="info" icon="git-branch-outline" title={`From quote ${doc.source_quote_number}`} /> : null}

      <SelectField
        label="Customer"
        value={doc.customer_id}
        placeholder="Choose a customer"
        options={customerOptions}
        onChange={(v) => patch({ customer_id: v })}
        searchable
        footerAction={{ label: 'New customer', onPress: () => router.push({ pathname: '/customers/edit', params: { returnTo: 'back' } }) }}
      />
      <TextField label="Title" optional value={title} onChangeText={setTitle} onBlur={() => title !== (doc.title ?? '') && patch({ title })} placeholder="e.g. Website redesign" />

      <View style={{ gap: space.sm }}>
        <SectionHeader title="Line items" />
        <Card padded={false}>
          {doc.items.map((it, i) => (
            <View key={it.id}>
              {i > 0 && <Divider inset={space.md} />}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${it.description}, ${formatQuantity(it.quantity_milli)} at ${money(it.unit_price_minor)}, ${money(lineAmount(it.quantity_milli, it.unit_price_minor))}. Edit`}
                onPress={() => router.push({ pathname: '/documents/item', params: { documentId: doc.id, itemId: it.id } })}
                style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.surfaceSunken }]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong" numberOfLines={3}>{it.description}</Text>
                  <Text variant="callout" color="textMuted" tabular>
                    {formatQuantity(it.quantity_milli)} × {money(it.unit_price_minor)}{it.tax_rate_bp ? ` · tax ${formatRateBp(it.tax_rate_bp)}` : ''}
                  </Text>
                </View>
                <Text variant="bodyStrong" tabular>{money(lineAmount(it.quantity_milli, it.unit_price_minor))}</Text>
                {doc.items.length > 1 ? (
                  <View style={styles.reorder}>
                    <Pressable accessibilityRole="button" accessibilityLabel="Move up" disabled={i === 0} onPress={() => move(it.id, -1)} hitSlop={6} style={{ opacity: i === 0 ? 0.3 : 1 }}>
                      <Icon name="chevron-up" size={18} color="textMuted" />
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel="Move down" disabled={i === doc.items.length - 1} onPress={() => move(it.id, 1)} hitSlop={6} style={{ opacity: i === doc.items.length - 1 ? 0.3 : 1 }}>
                      <Icon name="chevron-down" size={18} color="textMuted" />
                    </Pressable>
                  </View>
                ) : null}
              </Pressable>
            </View>
          ))}
          {doc.items.length > 0 && <Divider />}
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/documents/item', params: { documentId: doc.id } })} style={styles.addItem}>
            <Icon name="add-circle-outline" size={20} color="primary" />
            <Text variant="bodyStrong" color="primary">Add line item</Text>
          </Pressable>
        </Card>
      </View>

      <View style={{ gap: space.sm }}>
        <Text variant="subheading">Discount</Text>
        <Segmented value={doc.discount_type} onChange={(t) => { setDiscountText(''); saveDiscount(t, ''); }} options={[{ value: 'none', label: 'None' }, { value: 'percent', label: 'Percent' }, { value: 'amount', label: 'Amount' }]} />
        {doc.discount_type !== 'none' ? (
          <TextField label={doc.discount_type === 'percent' ? 'Discount %' : `Discount (${doc.currency})`} value={discountText} onChangeText={setDiscountText} onBlur={() => saveDiscount(doc.discount_type, discountText)} keyboardType="decimal-pad" error={discountError} />
        ) : null}
      </View>

      <TotalsCard subtotal={totals.subtotal} discount={totals.discount} tax={totals.tax} total={totals.total} currency={doc.currency} />

      <Group title="Details">
        <View style={styles.pad}><SelectField label="Currency" value={doc.currency} options={currencies} onChange={(v) => patch({ currency: v })} searchable /></View>
        <View style={styles.pad}><DateField label="Issue date" value={doc.issue_date} onChange={(v) => v && patch({ issue_date: v })} timezone={ws.timezone} locale={ws.locale} /></View>
        <View style={styles.pad}><DateField label={doc.type === 'invoice' ? 'Due date' : 'Valid until'} optional value={doc.due_date} onChange={(v) => patch({ due_date: v })} timezone={ws.timezone} locale={ws.locale} /></View>
      </Group>

      {doc.type === 'invoice' ? (
        <TextField label="Payment instructions" optional value={instructions} onChangeText={setInstructions} onBlur={() => instructions !== (doc.payment_instructions ?? '') && patch({ payment_instructions: instructions })} multiline placeholder="Bank details, payment link or terms" />
      ) : null}
      <TextField label="Notes" optional value={notes} onChangeText={setNotes} onBlur={() => notes !== (doc.notes ?? '') && patch({ notes })} multiline placeholder="Shown on the document" />
      <Button title="Delete draft" variant="ghost" fullWidth onPress={remove} />
    </Screen>
  );
}

// ---------------------------------------------------------------------------
// Issued document
// ---------------------------------------------------------------------------

function IssuedView({ doc, today }: { doc: DocumentDetail; today: string }) {
  const db = useDb();
  const ws = useWorkspace();
  const s = deriveState(doc, today);
  const customer = parseSnapshot<CustomerSnapshot>(doc.customer_snapshot);
  const money = (m: number) => formatMoney(m, doc.currency, ws.locale);
  const noun = typeLabel(doc.type);
  const isInvoice = doc.type === 'invoice';
  const live = doc.status === 'issued' || doc.status === 'sent';

  const ctx = () => ({ doc, business: businessSnapshot(ws), customer, locale: ws.locale, today });
  const [share, sharing] = useAction(() => sharePdf(ctx()), `Couldn't share PDF`);
  const [preview, previewing] = useAction(() => previewPdf(ctx()), `Couldn't open PDF`);
  const [sent] = useAction(async () => {
    if (await confirm({ title: 'Mark as sent?', message: 'This records that you sent it. Opero does not send anything itself.', confirmLabel: 'Mark sent' })) await markSent(db, ws.id, doc.id);
  });
  const [accept] = useAction(() => markAccepted(db, ws.id, doc.id));
  const [decline] = useAction(async () => {
    if (await confirm({ title: 'Mark quote as declined?', confirmLabel: 'Declined' })) await markDeclined(db, ws.id, doc.id);
  });
  const [convert, converting] = useAction(async () => {
    const invoiceId = await convertQuoteToInvoice(db, ws, doc.id, { today });
    router.push(`/documents/${invoiceId}`);
  });
  const [duplicate] = useAction(async () => {
    const newId = await duplicateDocument(db, ws, doc.id, { today });
    router.push(`/documents/${newId}`);
  });
  const [voidIt] = useAction(async () => {
    const ok = await confirm({
      title: `Void ${noun.toLowerCase()} ${doc.number}?`,
      message: 'It stays in your records marked VOID and its number is not reused. This cannot be undone.',
      confirmLabel: 'Void',
      destructive: true,
    });
    if (ok) await voidDocument(db, ws.id, doc.id, null);
  }, `Couldn't void`);
  const [removePayment] = useAction(async (paymentId: string) => {
    if (await confirm({ title: 'Remove this payment?', confirmLabel: 'Remove', destructive: true })) await deletePayment(db, ws.id, paymentId);
  });

  return (
    <Screen footer={
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button title="Preview" icon="eye-outline" variant="secondary" loading={previewing} onPress={preview} style={{ flex: 1 }} />
        <Button title="Share PDF" icon="share-outline" loading={sharing} onPress={share} style={{ flex: 1.4 }} />
      </View>
    }>
      <Stack.Screen options={{ title: `${noun} ${doc.number}` }} />
      <View style={{ gap: space.xs }}>
        <View style={styles.titleRow}>
          <Text variant="title" accessibilityRole="header" style={{ flex: 1 }}>{doc.number}</Text>
          <StatusPill status={s.displayStatus} />
        </View>
        <Pressable accessibilityRole="link" disabled={!doc.customer_id} onPress={() => doc.customer_id && router.push(`/customers/${doc.customer_id}`)}>
          <Text variant="body" color="primary">{customer?.name ?? doc.customer_name}</Text>
        </Pressable>
        {doc.title ? <Text variant="callout" color="textMuted">{doc.title}</Text> : null}
      </View>

      {doc.status === 'void' ? <Banner tone="danger" icon="close-circle-outline" title="Void" message={doc.void_reason ?? 'This document has been voided and is kept for your records.'} /> : null}
      {s.isOverdue ? <Banner tone="danger" icon="alert-circle-outline" title={`Overdue · ${money(s.balance)}`} message={`Was due ${formatLocalDate(doc.due_date!, ws.locale)}.`} action="Remind" onAction={() => router.push({ pathname: '/email', params: { template: 'invoice_reminder', documentId: doc.id, customerId: doc.customer_id ?? '' } })} /> : null}
      {s.isExpired ? <Banner tone="warning" icon="time-outline" title="Quote expired" message={`Was valid until ${formatLocalDate(doc.due_date!, ws.locale)}.`} /> : null}

      <Card style={{ gap: space.md }}>
        <Row label="Issued" value={formatLocalDate(doc.issue_date, ws.locale)} />
        {doc.due_date ? <Row label={isInvoice ? 'Due' : 'Valid until'} value={formatLocalDate(doc.due_date, ws.locale)} /> : null}
        {doc.source_quote_number ? <Row label="From quote" value={doc.source_quote_number} /> : null}
      </Card>

      <View style={{ gap: space.sm }}>
        <SectionHeader title="Items" />
        <Card padded={false}>
          {doc.items.map((it, i) => (
            <View key={it.id}>
              {i > 0 && <Divider inset={space.md} />}
              <View style={styles.item}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong">{it.description}</Text>
                  <Text variant="callout" color="textMuted" tabular>{formatQuantity(it.quantity_milli)} × {money(it.unit_price_minor)}{it.tax_rate_bp ? ` · tax ${formatRateBp(it.tax_rate_bp)}` : ''}</Text>
                </View>
                <Text variant="bodyStrong" tabular>{money(lineAmount(it.quantity_milli, it.unit_price_minor))}</Text>
              </View>
            </View>
          ))}
        </Card>
      </View>
      <TotalsCard subtotal={doc.subtotal_minor} discount={doc.discount_minor} tax={doc.tax_minor} total={doc.total_minor} currency={doc.currency} paid={isInvoice ? s.paid : undefined} balance={isInvoice ? s.balance : undefined} />

      {isInvoice && (doc.payments.length > 0 || live) ? (
        <Group title="Payments" action={s.isOpen ? 'Record' : undefined} onAction={() => router.push({ pathname: '/documents/payment', params: { documentId: doc.id } })} footer="Payments are recorded manually. Opero doesn't collect money.">
          {doc.payments.length ? doc.payments.map((p) => (
            <ListRow key={p.id} icon="cash-outline" title={money(p.amount_minor)} subtitle={[formatLocalDate(p.paid_on, ws.locale), p.method, p.reference].filter(Boolean).join(' · ')} onLongPress={() => removePayment(p.id)} accessibilityHint="Long press to remove" />
          )) : <ListRow title="No payments recorded" subtitle={s.isOpen ? `Balance ${money(s.balance)}` : undefined} />}
        </Group>
      ) : null}

      {doc.status !== 'void' ? (
        <Group title="Actions">
          {isInvoice && s.isOpen ? <ListRow icon="cash-outline" title="Record payment" onPress={() => router.push({ pathname: '/documents/payment', params: { documentId: doc.id } })} /> : null}
          {doc.status === 'issued' ? <ListRow icon="paper-plane-outline" title="Mark as sent" subtitle="After you've shared it" onPress={sent} /> : null}
          {!isInvoice && live ? <ListRow icon="thumbs-up-outline" title="Mark accepted" onPress={accept} /> : null}
          {!isInvoice && (live || doc.status === 'accepted') ? <ListRow icon="thumbs-down-outline" title="Mark declined" onPress={decline} /> : null}
          {!isInvoice && ['issued', 'sent', 'accepted'].includes(doc.status) ? (
            doc.invoice_id
              ? <ListRow icon="receipt-outline" title="Open invoice" subtitle="Already converted" onPress={() => router.push(`/documents/${doc.invoice_id}`)} />
              : <ListRow icon="swap-horizontal-outline" title={converting ? 'Converting…' : 'Convert to invoice'} onPress={convert} />
          ) : null}
          <ListRow icon="mail-outline" title={isInvoice ? (s.isOpen ? 'Draft payment reminder' : 'Draft thank-you email') : 'Draft quote email'} onPress={() => router.push({ pathname: '/email', params: { template: isInvoice ? (s.isOpen ? 'invoice_reminder' : 'thank_you') : 'quote_delivery', documentId: doc.id, customerId: doc.customer_id ?? '' } })} />
          <ListRow icon="alarm-outline" title="Add follow-up task" onPress={() => router.push({ pathname: '/tasks/edit', params: { documentId: doc.id, customerId: doc.customer_id ?? '' } })} />
          <ListRow icon="copy-outline" title="Duplicate as new draft" onPress={duplicate} />
          {doc.payments.length === 0 ? <ListRow icon="close-circle-outline" title={`Void ${noun.toLowerCase()}`} destructive onPress={voidIt} /> : null}
        </Group>
      ) : (
        <Button title="Duplicate as new draft" variant="secondary" fullWidth onPress={duplicate} />
      )}

      {doc.notes ? <Card><Text variant="overline" color="textMuted">Notes</Text><Text variant="body">{doc.notes}</Text></Card> : null}
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text variant="callout" color="textMuted">{label}</Text>
      <Text variant="bodyStrong" tabular>{value}</Text>
    </View>
  );
}

function TotalsCard({ subtotal, discount, tax, total, currency, paid, balance }: { subtotal: number; discount: number; tax: number; total: number; currency: string; paid?: number; balance?: number }) {
  const ws = useWorkspace();
  const money = (m: number) => formatMoney(m, currency, ws.locale);
  return (
    <Card style={{ gap: space.sm }} accessibilityLabel={`Total ${money(total)}`}>
      <Row label="Subtotal" value={money(subtotal)} />
      {discount ? <Row label="Discount" value={`−${money(discount)}`} /> : null}
      {tax ? <Row label="Tax" value={money(tax)} /> : null}
      <Divider />
      <View style={styles.row}>
        <Text variant="heading">Total</Text>
        <Text variant="amount" tabular>{money(total)}</Text>
      </View>
      {paid !== undefined && paid > 0 ? <Row label="Paid" value={`−${money(paid)}`} /> : null}
      {balance !== undefined && paid !== undefined && paid > 0 ? (
        <View style={styles.row}>
          <Text variant="subheading">Balance due</Text>
          <Text variant="heading" tabular>{money(balance)}</Text>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  reorder: { gap: 2, marginLeft: -space.xs },
  addItem: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, minHeight: 48 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.md },
  pad: { padding: space.md },
});
