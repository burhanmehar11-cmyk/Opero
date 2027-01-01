import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { DateField } from '@/components/date-time-field';
import { Icon } from '@/components/icon';
import { DocumentExtras } from '@/components/document-extras';
import { setSetting } from '@/features/settings/repo';
import { haptic } from '@/lib/haptics';
import { HeroCard, LedgerRow, Rule, SectionTitle, SummaryRow, TextLink } from '@/components/ledger';
import { SelectField } from '@/components/option-sheet';
import { ScreenAction, useBack, useOpen } from '@/components/pane';
import { Screen } from '@/components/screen';
import { FilterChips, Segmented } from '@/components/segmented';
import { Banner, EmptyState, LoadingState } from '@/components/states';
import { StatusPill } from '@/components/status-pill';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { ProfitSummary } from '@/components/profit-summary';
import { ProLockedRow } from '@/components/pro-lock';
import { checkLimit, getUsage } from '@/features/billing/plans';
import { listCustomers } from '@/features/customers/repo';
import { pdfExtras, previewPdf, sharePdf } from '@/features/documents/pdf';
import { documentProfit } from '@/features/documents/profit';
import { formatMeasure, lineMeasure } from '@/features/documents/measure';
import { sectionName } from '@/features/documents/sections';
import { parseSpecs } from '@/features/documents/specs';
import { LANGUAGE_NAMES } from '@/features/documents/pdf-labels';
import { useProFeature } from '@/features/billing/use-pro-feature';
import {
  calcLine,
  DOCUMENT_LANGUAGES,
  updateDocumentLook,
  businessSnapshot,
  convertQuoteToInvoice,
  deleteDraft,
  deriveState,
  duplicateDocument,
  getDocument,
  issueDocument,
  markAccepted,
  markDeclined,
  markSent,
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
import { addDaysLocal, daysBetweenLocal, formatLocalDate } from '@/lib/dates';
import { currencyOptions } from '@/lib/locale';
import { isHttpsUrl } from '@/lib/validation';
import { calculateTotals, depositAmount, formatAmount, formatCode, formatQuantity, formatRateBp, lineAmount, minorToMajorString, parseMoneyInput, parseRateInput, type DiscountType } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

/** A quote or invoice: the draft editor or the issued view, full screen or as a pane. */
export function DocumentScreen({ id }: { id: string }) {
  const back = useBack();
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const q = useLiveQuery(async () => {
    const doc = await getDocument(db, id);
    return doc && doc.workspace_id === ws.id ? doc : null;
  }, ['documents', 'document_items', 'payment_records', 'customers'], [db, id, ws.id]);

  if (q.loading) return <LoadingState />;
  if (!q.data) return <Screen><EmptyState icon="document-outline" title="Document not found" message="It may have been deleted." action="Back" onAction={back} /></Screen>;
  return q.data.status === 'draft' ? <DraftEditor doc={q.data} today={today} /> : <IssuedView doc={q.data} today={today} />;
}

// ---------------------------------------------------------------------------
// Draft editor
// ---------------------------------------------------------------------------

function DraftEditor({ doc, today }: { doc: DocumentDetail; today: string }) {
  const back = useBack();
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const { colors } = useTheme();
  const customers = useLiveQuery(() => listCustomers(db, ws.id), ['customers'], [db, ws.id]);
  const [title, setTitle] = useState(doc.title ?? '');
  const [notes, setNotes] = useState(doc.notes ?? '');
  const [instructions, setInstructions] = useState(doc.payment_instructions ?? '');
  const [poNumber, setPoNumber] = useState(doc.po_number ?? '');
  const [shippingText, setShippingText] = useState(doc.shipping_minor ? minorToMajorString(doc.shipping_minor, doc.currency) : '');
  const [showShipping, setShowShipping] = useState(doc.shipping_minor > 0);
  // Saved terms / payment details picked on another screen arrive through the document.
  const [seen, setSeen] = useState({ notes: doc.notes, pay: doc.payment_instructions });
  if (seen.notes !== doc.notes || seen.pay !== doc.payment_instructions) {
    setSeen({ notes: doc.notes, pay: doc.payment_instructions });
    setNotes(doc.notes ?? '');
    setInstructions(doc.payment_instructions ?? '');
  }
  const langPro = useProFeature('languages');
  const [discountText, setDiscountText] = useState(
    doc.discount_type === 'percent' ? formatRateBp(doc.discount_value).replace('%', '') : doc.discount_type === 'amount' ? minorToMajorString(doc.discount_value, doc.currency) : '',
  );
  const [showDiscount, setShowDiscount] = useState(doc.discount_type !== 'none');
  const [payLink, setPayLink] = useState(doc.payment_link ?? '');
  const depositsPro = useProFeature('deposits');
  const linkPro = useProFeature('payment_link');
  const [depositText, setDepositText] = useState(
    doc.deposit_type === 'percent' ? formatRateBp(doc.deposit_value).replace('%', '') : doc.deposit_type === 'amount' ? minorToMajorString(doc.deposit_value, doc.currency) : '',
  );
  const [errors, setErrors] = useState<{ customer?: string; items?: string; discount?: string; deposit?: string; payLink?: string; shipping?: string }>({});

  const [patch] = useAction((p: Parameters<typeof updateDraft>[3]) => updateDraft(db, ws.id, doc.id, p));
  const currencies = useMemo(() => currencyOptions(doc.currency), [doc.currency]);
  const customerOptions = useMemo(() => (customers.data ?? []).map((c) => ({ value: c.id, label: c.name, description: [c.company, c.email].filter(Boolean).join(' · ') || null })), [customers.data]);
  const customer = customers.data?.find((c) => c.id === doc.customer_id);
  const noun = typeLabel(doc.type);
  const totals = calculateTotals({
    lines: doc.items.map(calcLine),
    discountType: doc.discount_type,
    discountValue: doc.discount_value,
    shippingMinor: doc.shipping_minor,
  });
  const amt = (m: number) => formatAmount(m, doc.currency, ws.locale);
  const profit = documentProfit(doc.items, totals.discount);

  const saveDiscount = (type: DiscountType, text: string) => {
    setErrors((e) => ({ ...e, discount: undefined }));
    if (type === 'none' || !text.trim()) return patch({ discount_type: type, discount_value: 0 });
    const v = type === 'percent' ? parseRateInput(text) : parseMoneyInput(text, doc.currency);
    if (v === null || v < 0) return setErrors((e) => ({ ...e, discount: type === 'percent' ? 'Enter 0–100' : 'Enter a valid amount' }));
    return patch({ discount_type: type, discount_value: v });
  };

  const saveDeposit = (type: DiscountType, text: string) => {
    setErrors((e) => ({ ...e, deposit: undefined }));
    if (type === 'none' || !text.trim()) return patch({ deposit_type: type, deposit_value: 0 });
    const v = type === 'percent' ? parseRateInput(text) : parseMoneyInput(text, doc.currency);
    if (v === null || v < 0) return setErrors((e) => ({ ...e, deposit: type === 'percent' ? 'Enter 0–100' : 'Enter a valid amount' }));
    if (type === 'amount' && v > totals.total) return setErrors((e) => ({ ...e, deposit: 'The deposit can’t be more than the total' }));
    return patch({ deposit_type: type, deposit_value: v });
  };
  const savePayLink = () => {
    const v = payLink.trim();
    if (v === (doc.payment_link ?? '')) return;
    if (v && !isHttpsUrl(v)) return setErrors((e) => ({ ...e, payLink: 'Enter a full link starting with https://' }));
    setErrors((e) => ({ ...e, payLink: undefined }));
    return patch({ payment_link: v });
  };
  const deposit = depositAmount(totals.total, doc.deposit_type, doc.deposit_value);
  const saveShipping = (text: string) => {
    setErrors((e) => ({ ...e, shipping: undefined }));
    const v = text.trim() ? parseMoneyInput(text, doc.currency) : 0;
    if (v === null || v < 0) return setErrors((e) => ({ ...e, shipping: 'Enter a valid amount' }));
    if (v === doc.shipping_minor) return;
    return patch({ shipping_minor: v });
  };
  const dueIn = (days: number) => patch({ due_date: addDaysLocal(doc.issue_date, days) });
  const dueDays = doc.due_date ? daysBetweenLocal(doc.issue_date, doc.due_date) : null;

  const changeCurrency = async (next: string) => {
    if (next === doc.currency) return;
    if (doc.items.length) {
      const ok = await confirm({
        title: `Change currency to ${next}?`,
        message: `Line prices stay as numbers (e.g. ${minorToMajorString(doc.items[0]!.unit_price_minor, doc.currency)}) and will be read as ${next}. Check every price after changing.`,
        confirmLabel: `Use ${next}`,
      });
      if (!ok) return;
    }
    await patch({ currency: next });
  };

  const [issue, issuing] = useAction(async () => {
    const next: typeof errors = {};
    if (!doc.customer_id) next.customer = `Choose who this ${noun.toLowerCase()} is for`;
    if (!doc.items.length) next.items = 'Add at least one line item';
    setErrors(next);
    if (next.customer || next.items) return;
    const limit = checkLimit(settings.plan, await getUsage(db, ws.id, ws.timezone), 'issue_document');
    if (!limit.allowed) {
      router.push({ pathname: '/paywall', params: { documentId: doc.id, reason: 'issue' } });
      return;
    }
    const ok = await confirm({
      title: `Issue ${noun.toLowerCase()}?`,
      message: `${customer?.name ?? 'Customer'} · ${formatCode(totals.total, doc.currency, ws.locale)}\n\nThis assigns the next number and freezes the contents, contact details and totals. Sharing is a separate step.`,
      confirmLabel: `Issue ${noun.toLowerCase()}`,
    });
    if (!ok) return;
    await issueDocument(db, ws, doc.id);
    haptic('success');
  }, `Couldn't issue`);

  const [remove] = useAction(async () => {
    if (!(await confirm({ title: 'Delete this draft?', message: "This can't be undone.", confirmLabel: 'Delete', destructive: true }))) return;
    await deleteDraft(db, ws.id, doc.id);
    back();
  });

  return (
    <Screen footer={
      <>
        <Button title={`Issue ${noun.toLowerCase()}`} size="lg" fullWidth loading={issuing} onPress={issue} />
        <Button title="Save draft" variant="link" fullWidth onPress={back} accessibilityHint="Drafts save automatically" />
      </>
    }>
      <ScreenAction label="Preview" onPress={() => router.push({ pathname: '/documents/preview', params: { id: doc.id } })} />
      <View style={{ gap: space.xs }}>
        <StatusPill status="draft" />
        <Text variant="hero" accessibilityRole="header">{noun}</Text>
        {doc.source_quote_number ? <Text variant="callout" color="textMuted">From quote {doc.source_quote_number}</Text> : null}
      </View>
      {!settings.tipsSeen.includes('editor') ? (
        <View style={[styles.tip, { backgroundColor: colors.primarySoft }]} accessibilityRole="summary">
          <Text variant="subheading" color="primary">Three steps</Text>
          <Text variant="callout">1 · Choose your customer{'\n'}2 · Add items — or pick from your saved items{'\n'}3 · Issue, then send it on WhatsApp or email</Text>
          <Text variant="caption" color="textMuted">Change the template, sign it and add notes under “Look & signature”.</Text>
          <TextLink label="Got it" onPress={() => setSetting(db, 'tipsSeen', [...settings.tipsSeen, 'editor'])} />
        </View>
      ) : null}

      <SelectField
        label="Customer"
        value={doc.customer_id}
        placeholder="Choose a customer"
        options={customerOptions}
        onChange={(v) => { setErrors((e) => ({ ...e, customer: undefined })); patch({ customer_id: v }); }}
        searchable
        hint={errors.customer ?? (customer?.company ? `${customer.name} · ${customer.company}` : undefined)}
        footerAction={{ label: 'New customer', onPress: () => router.push({ pathname: '/customers/edit', params: { returnTo: 'back' } }) }}
      />
      {errors.customer ? <Text variant="caption" color="danger" accessibilityRole="alert" style={{ marginTop: -space.md }}>{errors.customer}</Text> : null}

      <SpecsRow doc={doc} />

      <View>
        <SectionTitle title="Line items" />
        <View style={[styles.items, { borderColor: errors.items ? colors.danger : colors.border, backgroundColor: colors.surface }]}>
          {doc.items.map((it, i) => {
            const heading = sectionName(it.section);
            const newSection = heading !== null && heading !== sectionName(doc.items[i - 1]?.section);
            const m = lineMeasure(it);
            return (
            <View key={it.id}>
            {newSection ? (
              <View style={[styles.secHead, { backgroundColor: colors.surfaceSunken }, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                <Text variant="caption" color="textMuted" accessibilityRole="header" style={{ textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: '700' }}>{heading}</Text>
              </View>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${it.description}, ${formatQuantity(it.quantity_milli)}${it.unit ? ` ${it.unit}` : ''} at ${formatCode(it.unit_price_minor, doc.currency, ws.locale)}, ${amt(totals.lineAmounts[i] ?? 0)}. Edit`}
              onPress={() => router.push({ pathname: '/documents/item', params: { documentId: doc.id, itemId: it.id } })}
              style={({ pressed }) => [styles.item, i > 0 && !newSection && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }, pressed && { opacity: 0.6 }]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong" numberOfLines={3}>{it.description}</Text>
                {m ? <Text variant="callout" color="textMuted" tabular>{formatMeasure(m)}</Text> : null}
                <Text variant="callout" color="textMuted" tabular>{formatQuantity(it.quantity_milli)}{it.unit ? ` ${it.unit}` : ''} × {formatCode(it.unit_price_minor, doc.currency, ws.locale)}{it.tax_rate_bp ? ` · tax ${formatRateBp(it.tax_rate_bp)}` : ''}</Text>
                {totals.lineDiscounts[i] ? <Text variant="caption" color="success">Discount −{amt(totals.lineDiscounts[i]!)}{it.discount_type === 'percent' ? ` (${formatRateBp(it.discount_value)})` : ''}</Text> : null}
              </View>
              <Text variant="bodyStrong" tabular>{amt(totals.lineAmounts[i] ?? 0)}</Text>
            </Pressable>
            </View>
            );
          })}
          {!doc.items.length ? <Text variant="callout" color={errors.items ? 'danger' : 'textMuted'} style={styles.item}>{errors.items ?? 'No line items yet.'}</Text> : null}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <TextLink label="+ Add line item" onPress={() => { setErrors((e) => ({ ...e, items: undefined })); router.push({ pathname: '/documents/item', params: { documentId: doc.id } }); }} />
          <TextLink label="From saved items" onPress={() => { setErrors((e) => ({ ...e, items: undefined })); router.push({ pathname: '/items', params: { documentId: doc.id, currency: doc.currency } }); }} />
        </View>
      </View>

      <View style={{ gap: space.sm }}>
        <SectionTitle title="Summary" action={showDiscount ? undefined : 'Add discount'} onAction={() => setShowDiscount(true)} />
        <SummaryRow label="Subtotal" value={amt(totals.subtotal)} />
        <SummaryRow label={doc.discount_type === 'percent' && doc.discount_value ? `Discount (${formatRateBp(doc.discount_value)})` : 'Discount'} value={totals.discount ? `−${amt(totals.discount)}` : amt(0)} />
        <SummaryRow label="Tax" value={amt(totals.tax)} hint={totals.tax ? undefined : 'Set a tax rate on a line item if it applies'} />
        {showShipping ? (
          <TextField label={`Shipping · ${doc.currency}`} value={shippingText} onChangeText={setShippingText} onBlur={() => saveShipping(shippingText)} keyboardType="decimal-pad" error={errors.shipping} hint="Delivery or other charge, added after tax" />
        ) : (
          <TextLink label="+ Add shipping" onPress={() => setShowShipping(true)} />
        )}
        <Rule />
        <SummaryRow label="Total" value={formatCode(totals.total, doc.currency, ws.locale)} strong />
        {showDiscount ? (
          <View style={{ gap: space.sm, marginTop: space.sm }}>
            <Segmented value={doc.discount_type} onChange={(t) => { setDiscountText(''); saveDiscount(t, ''); if (t === 'none') setShowDiscount(false); }} options={[{ value: 'none', label: 'None' }, { value: 'percent', label: '%' }, { value: 'amount', label: doc.currency }]} />
            {doc.discount_type !== 'none' ? (
              <TextField label={doc.discount_type === 'percent' ? 'Discount %' : `Discount · ${doc.currency}`} value={discountText} onChangeText={setDiscountText} onBlur={() => saveDiscount(doc.discount_type, discountText)} keyboardType="decimal-pad" error={errors.discount} hint="Applied before tax, spread across lines" />
            ) : null}
          </View>
        ) : null}
      </View>

      {profit ? (
        <ProfitSummary profit={profit} format={(m) => formatCode(m, doc.currency, ws.locale)} />
      ) : doc.items.length ? (
        <Text variant="caption" color="textMuted">Tip: add what a line costs you to see your profit on this {noun.toLowerCase()}. Only you see it.</Text>
      ) : null}

      <View style={{ gap: space.sm }}>
        <SectionTitle title="Deposit" />
        {!depositsPro.allowed && doc.deposit_type === 'none' ? <ProLockedRow feature="deposits" /> : <Segmented value={doc.deposit_type} onChange={(t) => { setDepositText(''); saveDeposit(t, ''); }} options={[{ value: 'none', label: 'None' }, { value: 'percent', label: '%' }, { value: 'amount', label: doc.currency }]} />}
        {doc.deposit_type !== 'none' ? (
          <>
            <TextField label={doc.deposit_type === 'percent' ? 'Deposit %' : `Deposit · ${doc.currency}`} value={depositText} onChangeText={setDepositText} onBlur={() => saveDeposit(doc.deposit_type, depositText)} keyboardType="decimal-pad" error={errors.deposit} hint={doc.type === 'quote' ? 'Asked for when the customer accepts. Carried to the invoice.' : 'Shown as “Deposit due now” until it’s paid.'} />
            {deposit > 0 ? <SummaryRow label="Deposit requested" value={formatCode(deposit, doc.currency, ws.locale)} /> : null}
          </>
        ) : null}
      </View>

      <DateField label={doc.type === 'invoice' ? 'Due date' : 'Valid until'} optional value={doc.due_date} onChange={(v) => patch({ due_date: v })} timezone={ws.timezone} locale={ws.locale} />
      <FilterChips
        value={dueDays === null ? 'none' : String(dueDays)}
        onChange={(v) => (v === 'none' ? patch({ due_date: null }) : dueIn(Number(v)))}
        options={[
          ...(doc.type === 'invoice' ? [{ value: '0', label: 'On receipt' }] : []),
          { value: '7', label: '7 days' }, { value: '14', label: '14 days' }, { value: '30', label: '30 days' }, { value: '60', label: '60 days' },
          { value: 'none', label: doc.type === 'invoice' ? 'No due date' : 'No expiry' },
        ]}
      />
      <DateField label="Issue date" value={doc.issue_date} onChange={(v) => v && patch({ issue_date: v })} timezone={ws.timezone} locale={ws.locale} />
      <SelectField label="Currency" value={doc.currency} options={currencies} onChange={changeCurrency} searchable />
      <TextField label="Title" optional value={title} onChangeText={setTitle} onBlur={() => title !== (doc.title ?? '') && patch({ title })} placeholder="e.g. Brand identity design" />
      <TextField label="PO number" optional value={poNumber} onChangeText={setPoNumber} onBlur={() => poNumber !== (doc.po_number ?? '') && patch({ po_number: poNumber })} autoCapitalize="characters" placeholder="Your customer’s order reference" />
      {langPro.allowed || doc.language ? (
        <SelectField label="Document language" value={doc.language ?? 'en'} options={DOCUMENT_LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l] }))} onChange={(v) => updateDocumentLook(db, ws.id, doc.id, { language: v === 'en' ? null : v })} hint="Labels such as “Invoice”, “Total” and “Due date”. Your own text is printed as you wrote it." />
      ) : (
        <ProLockedRow feature="languages" />
      )}
      {doc.type === 'invoice' ? (
        <View>
          <TextField label="Payment instructions" optional value={instructions} onChangeText={setInstructions} onBlur={() => instructions !== (doc.payment_instructions ?? '') && patch({ payment_instructions: instructions })} multiline placeholder="Bank details or how to pay" />
          <TextLink label="Choose a saved payment method" onPress={() => router.push({ pathname: '/texts', params: { kind: 'payment', documentId: doc.id } })} />
        </View>
      ) : null}
      {!linkPro.allowed && !doc.payment_link ? <ProLockedRow feature="payment_link" /> : <TextField label="Payment link" optional value={payLink} onChangeText={setPayLink} onBlur={savePayLink} keyboardType="url" autoCapitalize="none" autoCorrect={false} error={errors.payLink} placeholder="https://…" hint={doc.type === 'invoice' ? 'Printed with a QR code so the customer can pay online.' : 'Printed when a deposit is requested.'} />}
      <View>
        <TextField label="Terms & notes" optional value={notes} onChangeText={setNotes} onBlur={() => notes !== (doc.notes ?? '') && patch({ notes })} multiline placeholder="e.g. Payment within 14 days. Shown on the document" />
        <TextLink label="Choose saved terms" onPress={() => router.push({ pathname: '/texts', params: { kind: 'terms', documentId: doc.id } })} />
      </View>
      <DocumentExtras doc={doc} />
      <Button title="Delete draft" variant="link" fullWidth onPress={remove} />
    </Screen>
  );
}

// ---------------------------------------------------------------------------
// Issued document
// ---------------------------------------------------------------------------

function IssuedView({ doc, today }: { doc: DocumentDetail; today: string }) {
  const open = useOpen();
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const s = deriveState(doc, today);
  const customer = parseSnapshot<CustomerSnapshot>(doc.customer_snapshot);
  const code = (m: number) => formatCode(m, doc.currency, ws.locale);
  const amt = (m: number) => formatAmount(m, doc.currency, ws.locale);
  const profit = documentProfit(doc.items, doc.discount_minor);
  const noun = typeLabel(doc.type);
  const isInvoice = doc.type === 'invoice';
  const live = doc.status === 'issued' || doc.status === 'sent';
  const reversed = new Set(doc.payments.filter((p) => p.kind === 'reversal').map((p) => p.reverses_id));

  const [print] = useAction(async () => previewPdf({ doc, business: businessSnapshot(ws), customer, locale: ws.locale, today, paper: settings.paper, ...(await pdfExtras(db, doc, settings)) }), `Couldn't print`);
  const [share, sharing] = useAction(async () => sharePdf({ doc, business: businessSnapshot(ws), customer, locale: ws.locale, today, paper: settings.paper, ...(await pdfExtras(db, doc, settings)) }), `Couldn't share PDF`);
  const openSend = () => router.push({ pathname: '/send', params: { documentId: doc.id } });
  const [sent] = useAction(async () => {
    if (await confirm({ title: 'Mark as sent?', message: 'Records that you sent it yourself. Opero never sends anything, and sharing alone doesn’t count as sent.', confirmLabel: 'Mark as sent' })) await markSent(db, ws.id, doc.id);
  });
  const [accept] = useAction(async () => {
    if (await confirm({ title: 'Mark quote accepted?', message: `Records ${customer?.name ?? 'the customer'}’s acceptance today.`, confirmLabel: 'Accepted' })) await markAccepted(db, ws.id, doc.id);
  });
  const [decline] = useAction(async () => {
    if (await confirm({ title: 'Mark quote declined?', confirmLabel: 'Declined' })) await markDeclined(db, ws.id, doc.id);
  });
  const [convert, converting] = useAction(async () => {
    const invoiceId = await convertQuoteToInvoice(db, ws, doc.id, { today });
    open(`/documents/${invoiceId}`);
  });
  const [duplicate] = useAction(async (asType?: 'quote' | 'invoice') => {
    const newId = await duplicateDocument(db, ws, doc.id, { today, asType });
    open(`/documents/${newId}`);
  });
  const [voidIt] = useAction(async () => {
    const ok = await confirm({ title: `Void ${noun.toLowerCase()} ${doc.number}?`, message: 'It stays in your records marked VOID and the number is never reused. To correct it, duplicate and issue a new one.', confirmLabel: 'Void', destructive: true });
    if (ok) await voidDocument(db, ws.id, doc.id, null);
  }, `Couldn't void`);

  const paymentMenu = (paymentId: string) => {
    const go = () => router.push({ pathname: '/documents/payment', params: { documentId: doc.id, reverse: paymentId } });
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions({ options: ['Reverse this payment', 'Cancel'], destructiveButtonIndex: 0, cancelButtonIndex: 1 }, (i) => i === 0 && go());
    } else {
      Alert.alert('Payment', 'Reverse this payment? The original stays in the history with a linked reversal.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Reverse', style: 'destructive', onPress: go }]);
    }
  };

  // Primary action follows the current state.
  const primary: { title: string; onPress: () => void; loading?: boolean } =
    isInvoice && s.isOpen ? { title: doc.payments.length ? 'Record another payment' : 'Record payment', onPress: () => router.push({ pathname: '/documents/payment', params: { documentId: doc.id } }) }
    : !isInvoice && doc.status === 'sent' ? { title: 'Mark accepted', onPress: accept }
    : !isInvoice && doc.status === 'accepted' ? (doc.invoice_id ? { title: 'Open invoice', onPress: () => open(`/documents/${doc.invoice_id}`) } : { title: 'Create invoice', onPress: convert, loading: converting })
    : live ? { title: `Send ${noun.toLowerCase()}`, onPress: openSend }
    : { title: 'Share PDF', onPress: share, loading: sharing };

  return (
    <Screen footer={
      <>
        <Button title={primary.title} size="lg" fullWidth loading={primary.loading} onPress={primary.onPress} />
        {live && primary.onPress !== openSend ? <Button title={`Send ${noun.toLowerCase()}`} variant="link" fullWidth onPress={openSend} />
          : doc.status === 'issued' ? <Button title="Mark as sent" variant="link" fullWidth onPress={sent} />
          : primary.title !== 'Share PDF' ? <Button title="Share PDF" variant="link" fullWidth loading={sharing} onPress={share} /> : null}
      </>
    }>
      <ScreenAction label="Preview" onPress={() => router.push({ pathname: '/documents/preview', params: { id: doc.id } })} />
      <View style={{ gap: space.xs }}>
        <StatusPill status={s.displayStatus} />
        <Text variant="hero" accessibilityRole="header">{noun} {doc.number}</Text>
        <Pressable accessibilityRole="link" disabled={!doc.customer_id} onPress={() => doc.customer_id && router.push(`/customers/${doc.customer_id}`)}>
          <Text variant="body" color="textMuted">{[customer?.name ?? doc.customer_name, customer?.company].filter(Boolean).join(' · ')}</Text>
        </Pressable>
      </View>

      {doc.status === 'void' ? <Banner tone="danger" icon="remove-circle-outline" title="Void" message={doc.void_reason ?? 'Kept for your records. The number is not reused.'} /> : null}

      {isInvoice ? (
        <HeroCard
          overline={s.depositDue > 0 ? 'Deposit due now' : s.balance <= 0 && doc.status !== 'void' ? 'Paid in full' : 'Balance due'}
          title={code(s.depositDue > 0 ? s.depositDue : Math.max(s.balance, 0))}
          meta={s.depositDue > 0 ? `Balance ${code(s.balance)}${doc.due_date ? ` · due ${formatLocalDate(doc.due_date, ws.locale, { day: 'numeric', month: 'long' })}` : ''}` : s.isOverdue ? `Overdue · was due ${formatLocalDate(doc.due_date!, ws.locale, { day: 'numeric', month: 'long', year: 'numeric' })}` : doc.due_date ? `Due ${formatLocalDate(doc.due_date, ws.locale, { day: 'numeric', month: 'long', year: 'numeric' })}` : null}
        />
      ) : (
        <HeroCard
          overline={doc.status === 'accepted' ? 'Accepted' : s.isExpired ? 'Expired' : 'Quote total'}
          title={code(doc.total_minor)}
          meta={doc.due_date ? `${s.isExpired ? 'Was valid' : 'Valid'} until ${formatLocalDate(doc.due_date, ws.locale, { day: 'numeric', month: 'long', year: 'numeric' })}` : null}
        />
      )}
      {s.isOverdue ? (
        <Banner tone="danger" icon="alert-circle-outline" title="Overdue" message="Send a polite reminder with the remaining balance." action="Draft reminder" onAction={() => router.push({ pathname: '/email', params: { template: 'invoice_reminder', documentId: doc.id, customerId: doc.customer_id ?? '' } })} />
      ) : null}

      <View style={{ gap: space.sm }}>
        <SectionTitle title="Breakdown" />
        {doc.items.map((it) => (
          <SummaryRow key={it.id} label={`${it.description} · ${formatQuantity(it.quantity_milli)} × ${amt(it.unit_price_minor)}`} value={amt(lineAmount(it.quantity_milli, it.unit_price_minor))} />
        ))}
        <Rule />
        {doc.discount_minor ? <SummaryRow label="Discount" value={`−${amt(doc.discount_minor)}`} /> : null}
        {doc.tax_minor ? <SummaryRow label="Tax" value={amt(doc.tax_minor)} /> : null}
        <SummaryRow label={`${noun} total`} value={code(doc.total_minor)} />
        {isInvoice ? <SummaryRow label="Payments received" value={code(s.paid)} /> : null}
      </View>

      {profit ? <ProfitSummary profit={profit} format={code} /> : null}

      {isInvoice && doc.payments.length ? (
        <View>
          <SectionTitle title="Payment history" />
          {doc.payments.map((p) => {
            const isRev = p.kind === 'reversal';
            const wasReversed = reversed.has(p.id);
            return (
              <LedgerRow
                key={p.id}
                title={isRev ? 'Reversal' : p.method ?? 'Payment'}
                meta={`${formatLocalDate(p.paid_on, ws.locale)} · ${isRev ? p.reason ?? 'Correction' : wasReversed ? 'Reversed' : 'Recorded manually'}${p.reference ? ` · ${p.reference}` : ''}`}
                value={`${isRev ? '−' : ''}${amt(p.amount_minor)}`}
                valueColor={isRev ? 'danger' : wasReversed ? 'textMuted' : 'text'}
                onPress={!isRev && !wasReversed && doc.status !== 'void' ? () => paymentMenu(p.id) : undefined}
                chevron={false}
              />
            );
          })}
          <Text variant="caption" color="textMuted" style={{ marginTop: space.sm }}>Payments are recorded by you. Opero doesn’t collect money. Tap a payment to reverse a mistake.</Text>
        </View>
      ) : null}

      {doc.payment_link && live && (isInvoice ? s.isOpen : doc.deposit_minor > 0) ? (
        <View>
          <SectionTitle title="Get paid" />
          <LedgerRow icon="qr-code-outline" title="Payment link & QR" meta={hostOf(doc.payment_link)} onPress={() => router.push({ pathname: '/documents/pay', params: { id: doc.id } })} />
        </View>
      ) : null}

      {doc.source_quote_id ? <TextLink label={`View linked quote ${doc.source_quote_number ?? ''}`} onPress={() => open(`/documents/${doc.source_quote_id}`)} /> : null}
      {!isInvoice && doc.invoice_id ? <TextLink label="View linked invoice" onPress={() => open(`/documents/${doc.invoice_id}`)} /> : null}

      {doc.status !== 'void' ? (
        <View>
          <SectionTitle title="More actions" />
          {!isInvoice && live ? <LedgerRow icon="thumbs-up-outline" title="Mark accepted" onPress={accept} /> : null}
          {!isInvoice && (live || doc.status === 'accepted') ? <LedgerRow icon="thumbs-down-outline" title="Mark declined" onPress={decline} /> : null}
          {!isInvoice && ['issued', 'sent', 'accepted'].includes(doc.status) && !doc.invoice_id ? <LedgerRow icon="swap-horizontal-outline" title="Create invoice from quote" meta="Copies the lines into a draft invoice, once" onPress={convert} /> : null}
          <LedgerRow icon="mail-outline" title={isInvoice ? (s.isOpen ? 'Draft payment reminder' : 'Draft thank-you') : 'Draft quote email'} onPress={() => router.push({ pathname: '/email', params: { template: isInvoice ? (s.isOpen ? 'invoice_reminder' : 'thank_you') : 'quote_delivery', documentId: doc.id, customerId: doc.customer_id ?? '' } })} />
          <LedgerRow icon="alarm-outline" title="Add follow-up task" onPress={() => router.push({ pathname: '/tasks/edit', params: { documentId: doc.id, customerId: doc.customer_id ?? '' } })} />
          {isInvoice && live ? <LedgerRow icon="repeat-outline" title="Repeat this invoice" meta="Create a draft weekly, monthly, quarterly or yearly" onPress={() => router.push({ pathname: '/recurring/edit', params: { documentId: doc.id } })} /> : null}
          <LedgerRow icon="print-outline" title="Print" meta="Send the PDF to a printer" onPress={print} />
          <LedgerRow icon="copy-outline" title="Duplicate as new draft" onPress={() => duplicate()} />
          {s.paid === 0 ? <LedgerRow icon="remove-circle-outline" title={`Void ${noun.toLowerCase()}`} valueColor="danger" onPress={voidIt} /> : <LedgerRow icon="information-circle-outline" title="Voiding is blocked" meta="Reverse recorded payments first, then void." />}
        </View>
      ) : (
        <Button title="Duplicate as new draft" variant="secondary" fullWidth onPress={() => duplicate()} />
      )}

      {doc.status !== 'void' ? <DocumentExtras doc={doc} /> : null}

      <View style={{ gap: space.xs }}>
        <Text variant="caption" color="textMuted">Issued {doc.issued_at ? formatLocalDate(doc.issue_date, ws.locale) : ''}{doc.sent_at ? ' · marked sent' : ''}. The issued document keeps its original customer and business details.</Text>
        {doc.notes ? <Text variant="callout" color="textMuted">Note: {doc.notes}</Text> : null}
      </View>
      <View style={styles.spacer}><Icon name="lock-closed-outline" size={14} color="textMuted" /><Text variant="caption" color="textMuted">Contents locked after issue</Text></View>
    </Screen>
  );
}

function hostOf(url: string): string {
  return url.replace(/^https:\/\//i, '').split(/[/?#]/)[0] ?? url;
}

/** Specification sections (brand, gauge, colour…) printed before the prices. */
function SpecsRow({ doc }: { doc: DocumentDetail }) {
  const open = useOpen();
  const specs = parseSpecs(doc.specs);
  const rows = specs.reduce((n, s) => n + s.rows.length, 0);
  return (
    <LedgerRow
      icon="list-outline"
      title="Specifications"
      meta={specs.length ? `${specs.map((s) => s.title || 'Untitled').join(' · ')} · ${rows} ${rows === 1 ? 'row' : 'rows'}` : 'Brand, thickness, colour… printed before the prices'}
      onPress={() => open(`/documents/specs?id=${encodeURIComponent(doc.id)}`)}
      accessibilityLabel={specs.length ? `Specifications, ${specs.length} sections. Edit` : 'Add specifications'}
    />
  );
}

const styles = StyleSheet.create({
  tip: { borderRadius: radius.lg, padding: space.lg, gap: space.xs },
  items: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  secHead: { paddingHorizontal: space.md, paddingVertical: space.xs + 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  spacer: { flexDirection: 'row', alignItems: 'center', gap: space.xs, justifyContent: 'center' },
});
