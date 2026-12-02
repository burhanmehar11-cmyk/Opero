import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { DateTimeField } from '@/components/date-time-field';
import { Icon, type IconName } from '@/components/icon';
import { LedgerRow, SummaryRow } from '@/components/ledger';
import { SelectField } from '@/components/option-sheet';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { ACTION_LABEL, isWriteAction, type CustomerRef, type ProposedAction } from '@/features/assistant/schema';
import { listCustomers } from '@/features/customers/repo';
import { listDocuments, receivablesByCurrency } from '@/features/documents/repo';
import { searchRecords, type SearchResult } from '@/features/search/repo';
import { useLiveQuery } from '@/hooks/use-live-query';
import { formatInstant } from '@/lib/dates';
import { currencyOptions, timeZoneLabel } from '@/lib/locale';
import { formatCode, lineAmount, minorToMajorString, parseMoneyInput, parseQuantityInput, formatQuantity } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

const ICON: Record<ProposedAction['type'], IconName> = {
  create_customer: 'person-add-outline',
  create_task: 'alarm-outline',
  create_quote_draft: 'document-text-outline',
  create_invoice_draft: 'receipt-outline',
  create_note: 'create-outline',
  draft_email: 'mail-outline',
  search_records: 'search-outline',
};

const TITLE: Partial<Record<ProposedAction['type'], string>> = {
  create_task: 'Follow-up task',
  create_customer: 'New customer',
};

/**
 * One proposed action: a read-only summary with its own Edit control, so correcting the
 * Friday reminder leaves the quote untouched. Removing it excludes it from the commit.
 */
export function ActionCard({ action, onChange, onRemove, onError, today }: {
  action: ProposedAction; onChange: (a: ProposedAction) => void; onRemove: () => void; onError: (msg: string | null) => void; today: string;
}) {
  const { colors } = useTheme();
  const [editing, setEditing] = useState(false);
  const title = TITLE[action.type] ?? ACTION_LABEL[action.type];
  const editable = isWriteAction(action) || action.type === 'draft_email';
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: editing ? colors.primary : colors.border }]}>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
          <Icon name={ICON[action.type]} size={18} color="onPrimarySoft" />
        </View>
        <Text variant="bodyStrong" style={{ flex: 1 }} accessibilityRole="header">{title}</Text>
        {editable ? (
          <Pressable accessibilityRole="button" accessibilityLabel={editing ? `Done editing ${title}` : `Edit ${title}`} onPress={() => setEditing((e) => !e)} hitSlop={12}>
            <Text variant="subheading" color="primary">{editing ? 'Done' : 'Edit'}</Text>
          </Pressable>
        ) : null}
      </View>
      {editing ? (
        <View style={{ gap: space.lg }}>
          <ActionFields action={action} onChange={onChange} onError={onError} />
          <Pressable accessibilityRole="button" onPress={onRemove} hitSlop={8} style={styles.remove}>
            <Icon name="remove-circle-outline" size={18} color="danger" />
            <Text variant="subheading" color="danger">Remove from this capture</Text>
          </Pressable>
        </View>
      ) : (
        <ActionSummary action={action} today={today} />
      )}
    </View>
  );
}

function customerName(ref: CustomerRef | null) {
  if (!ref) return 'No customer';
  if (ref.kind === 'unresolved') return `Choose “${ref.name}”`;
  return `${ref.name.replace(/^Sample · /, '')}${ref.kind === 'new' ? ' (new)' : ''}`;
}

function ActionSummary({ action, today }: { action: ProposedAction; today: string }) {
  const ws = useWorkspace();
  switch (action.type) {
    case 'create_customer':
      return (
        <View style={styles.rows}>
          <SummaryRow label="Name" value={action.name} />
          {action.company ? <SummaryRow label="Company" value={action.company} /> : null}
          <SummaryRow label="Contact details" value={action.email ?? 'None yet'} />
        </View>
      );
    case 'create_task':
      return (
        <View style={styles.rows}>
          <SummaryRow label="Task" value={action.title} />
          {action.due_at ? (
            <>
              <SummaryRow label="Date" value={formatInstant(action.due_at, ws.timezone, ws.locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} />
              <SummaryRow label="Time" value={`${formatInstant(action.due_at, ws.timezone, ws.locale, { hour: 'numeric', minute: '2-digit' })} · ${timeZoneLabel(ws.timezone).split(' · ')[0]}`} />
            </>
          ) : (
            <SummaryRow label="Date" value="No date — tap Edit to add one" color="warning" />
          )}
          <SummaryRow label="Reminder" value={action.reminder_at ? 'At due time' : 'None'} />
          {action.customer ? <SummaryRow label="Customer" value={customerName(action.customer)} color={action.customer.kind === 'unresolved' ? 'warning' : undefined} /> : null}
        </View>
      );
    case 'create_quote_draft':
    case 'create_invoice_draft': {
      const total = action.items.reduce((s, i) => s + lineAmount(i.quantity_milli, i.unit_price_minor), 0);
      const item = action.items[0]!;
      return (
        <View style={styles.rows}>
          <SummaryRow label="Customer" value={customerName(action.customer)} color={!action.customer || action.customer.kind === 'unresolved' ? 'warning' : undefined} />
          <SummaryRow label="Service" value={item.description} />
          {item.quantity_milli !== 1000 ? <SummaryRow label="Quantity" value={`${formatQuantity(item.quantity_milli)} × ${formatCode(item.unit_price_minor, action.currency, ws.locale)}`} /> : null}
          <SummaryRow label="Total" value={total ? formatCode(total, action.currency, ws.locale) : 'Add an amount'} color={total ? undefined : 'warning'} />
          <Text variant="caption" color="textMuted">Saved as a draft. Tax and discounts can be added before you issue it.</Text>
        </View>
      );
    }
    case 'create_note':
      return (
        <View style={styles.rows}>
          <SummaryRow label="Customer" value={customerName(action.customer)} />
          <Text variant="body">{action.body}</Text>
        </View>
      );
    case 'draft_email':
      return (
        <View style={styles.rows}>
          <SummaryRow label="Template" value={{ follow_up: 'Follow-up', quote_delivery: 'Send a quote', invoice_reminder: 'Payment reminder', thank_you: 'Thank you' }[action.template]} />
          <SummaryRow label="Customer" value={customerName(action.customer)} />
          <Text variant="caption" color="textMuted">You’ll edit it next and send it yourself. Opero never sends email.</Text>
        </View>
      );
    case 'search_records':
      return <SearchPreview kind={action.kind} query={action.query} today={today} />;
  }
}

export function CustomerPicker({ value, onChange, label = 'Customer' }: { value: CustomerRef | null; onChange: (r: CustomerRef | null) => void; label?: string }) {
  const db = useDb();
  const ws = useWorkspace();
  const list = useLiveQuery(() => listCustomers(db, ws.id), ['customers'], [db, ws.id]);
  const options = [
    ...(value?.kind === 'new' ? [{ value: `new:${value.ref}`, label: `${value.name} (new customer)` }] : []),
    { value: '', label: 'No customer' },
    ...(list.data ?? []).map((c) => ({ value: c.id, label: c.name, description: [c.company, c.email].filter(Boolean).join(' · ') || null })),
  ];
  const current = !value ? '' : value.kind === 'existing' ? value.id : value.kind === 'new' ? `new:${value.ref}` : null;
  return (
    <SelectField
      label={label}
      value={current}
      placeholder={value?.kind === 'unresolved' ? `Choose “${value.name}”` : 'Choose'}
      options={options}
      searchable
      onChange={(v) => {
        if (!v) return onChange(null);
        if (v.startsWith('new:')) return;
        const c = list.data?.find((x) => x.id === v);
        if (c) onChange({ kind: 'existing', id: c.id, name: c.name });
      }}
    />
  );
}

function ActionFields({ action, onChange, onError }: { action: ProposedAction; onChange: (a: ProposedAction) => void; onError: (msg: string | null) => void }) {
  const ws = useWorkspace();
  const doc = action.type === 'create_quote_draft' || action.type === 'create_invoice_draft' ? action : null;
  const [amountText, setAmountText] = useState(() => (doc ? minorToMajorString(doc.items[0]?.unit_price_minor ?? 0, doc.currency) : ''));
  const [qtyText, setQtyText] = useState(() => (doc ? formatQuantity(doc.items[0]?.quantity_milli ?? 1000) : '1'));

  switch (action.type) {
    case 'create_customer':
      return (
        <>
          <TextField label="Name" value={action.name} onChangeText={(name) => onChange({ ...action, name })} />
          <TextField label="Company" optional value={action.company ?? ''} onChangeText={(company) => onChange({ ...action, company: company || null })} />
          <TextField
            label="Email"
            optional
            value={action.email ?? ''}
            keyboardType="email-address"
            autoCapitalize="none"
            onChangeText={(email) => {
              const v = email.trim();
              onError(v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Enter a valid email or leave it blank' : null);
              onChange({ ...action, email: v || null });
            }}
            hint="Left blank unless you add it — Opero never guesses contact details."
          />
        </>
      );
    case 'create_task':
      return (
        <>
          <TextField label="Task" value={action.title} onChangeText={(title) => onChange({ ...action, title })} />
          <CustomerPicker value={action.customer} onChange={(customer) => onChange({ ...action, customer })} />
          <DateTimeField label="Due" optional value={action.due_at} timezone={ws.timezone} locale={ws.locale} onChange={(due_at) => onChange({ ...action, due_at, reminder_at: action.reminder_at && due_at ? due_at : null })} />
          {action.due_at ? (
            <View style={styles.switchRow}>
              <Text variant="body" style={{ flex: 1 }}>Remind me at the due time</Text>
              <Switch value={!!action.reminder_at} onValueChange={(v) => onChange({ ...action, reminder_at: v ? action.due_at : null })} accessibilityLabel="Reminder at due time" />
            </View>
          ) : null}
        </>
      );
    case 'create_quote_draft':
    case 'create_invoice_draft': {
      const item = action.items[0]!;
      const setItem = (patch: Partial<typeof item>) => onChange({ ...action, items: [{ ...item, ...patch }, ...action.items.slice(1)] });
      return (
        <>
          <CustomerPicker value={action.customer} onChange={(customer) => onChange({ ...action, customer })} />
          <TextField label="Service" value={item.description} onChangeText={(description) => { onChange({ ...action, title: description, items: [{ ...item, description }, ...action.items.slice(1)] }); }} />
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <View style={{ flex: 0.8 }}>
              <TextField label="Qty" value={qtyText} keyboardType="decimal-pad" onChangeText={(t) => {
                setQtyText(t);
                const q = parseQuantityInput(t);
                onError(q === null || q <= 0 ? 'Quantity must be more than zero' : null);
                if (q && q > 0) setItem({ quantity_milli: q });
              }} />
            </View>
            <View style={{ flex: 1.4 }}>
              <TextField label={`Rate · ${action.currency}`} value={amountText} keyboardType="decimal-pad" onChangeText={(t) => {
                setAmountText(t);
                const v = parseMoneyInput(t, action.currency);
                onError(v === null || v < 0 ? 'Enter a valid amount' : null);
                if (v !== null && v >= 0) setItem({ unit_price_minor: v });
              }} />
            </View>
          </View>
          <SelectField label="Currency" value={action.currency} options={currencyOptions(action.currency)} searchable onChange={(currency) => {
            const v = parseMoneyInput(amountText, currency);
            onChange({ ...action, currency, items: v !== null ? [{ ...item, unit_price_minor: v }, ...action.items.slice(1)] : action.items });
          }} hint="Changing currency keeps the number you typed — check it's right." />
        </>
      );
    }
    case 'create_note':
      return (
        <>
          <CustomerPicker value={action.customer} onChange={(customer) => customer && onChange({ ...action, customer })} />
          <TextField label="Note" value={action.body} multiline onChangeText={(body) => onChange({ ...action, body })} />
        </>
      );
    case 'draft_email':
      return <CustomerPicker value={action.customer} onChange={(customer) => onChange({ ...action, customer })} />;
    case 'search_records':
      return null;
  }
}

function SearchPreview({ kind, query, today }: { kind: 'outstanding' | 'text'; query: string; today: string }) {
  const db = useDb();
  const ws = useWorkspace();
  const q = useLiveQuery(async () => {
    if (kind === 'outstanding') {
      const [totals, open] = await Promise.all([receivablesByCurrency(db, ws.id, today), listDocuments(db, ws.id, { type: 'invoice', filter: 'open', today })]);
      return { totals, open, results: [] as SearchResult[] };
    }
    return { totals: [], open: [], results: await searchRecords(db, ws.id, query, { limit: 10 }) };
  }, ['documents', 'payment_records', 'customers', 'tasks', 'customer_notes'], [db, ws.id, kind, query, today]);
  if (!q.data) return null;
  if (kind === 'outstanding') {
    if (!q.data.open.length) return <Text variant="body">No matching invoice — nobody owes you money right now.</Text>;
    return (
      <View>
        {q.data.totals.map((t) => (
          <Text key={t.currency} variant="heading" tabular>{formatCode(t.outstanding, t.currency, ws.locale)} · {t.count} open</Text>
        ))}
        {q.data.open.map((d, i) => (
          <LedgerRow key={d.id} title={d.customer_name ?? 'No customer'} meta={d.number} value={formatCode(d.total_minor - d.paid_minor, d.currency, ws.locale)} divider={i < q.data!.open.length - 1} onPress={() => router.replace(`/documents/${d.id}`)} />
        ))}
        <Text variant="caption" color="textMuted">From your issued invoices and recorded payments.</Text>
      </View>
    );
  }
  if (!q.data.results.length) return <Text variant="body">No records match “{query}”.</Text>;
  return (
    <View>
      {q.data.results.map((r, i) => (
        <LedgerRow key={`${r.kind}-${r.id}`} title={r.title} meta={r.snippet} divider={i < q.data!.results.length - 1} onPress={() => router.replace((r.kind === 'customer' || r.kind === 'note' ? `/customers/${r.target}` : r.kind === 'task' ? `/tasks/${r.target}` : `/documents/${r.target}`) as never)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: { width: 32, height: 32, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  rows: { gap: space.xs },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  remove: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 40 },
});
