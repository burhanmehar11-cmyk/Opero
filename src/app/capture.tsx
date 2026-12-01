import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { DateTimeField } from '@/components/date-time-field';
import { Icon } from '@/components/icon';
import { ListRow } from '@/components/list-row';
import { SelectField } from '@/components/option-sheet';
import { Group } from '@/components/section';
import { Banner } from '@/components/states';
import { Tag } from '@/components/status-pill';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { confirmProposal, recordCancelled, undoCapture, type ConfirmResult } from '@/features/assistant/confirm';
import { parseWithProviders } from '@/features/assistant/provider';
import { chooseCandidate, resolveProposal, type Candidate } from '@/features/assistant/resolve';
import { ACTION_LABEL, isWriteAction, type CustomerRef, type Proposal, type ProposedAction } from '@/features/assistant/schema';
import { listCustomers } from '@/features/customers/repo';
import { listDocuments, receivablesByCurrency } from '@/features/documents/repo';
import { cancelReminder, reminderPermission, requestReminderPermission, scheduleReminder } from '@/features/notifications/reminders';
import { searchRecords, type SearchResult } from '@/features/search/repo';
import { getTask } from '@/features/tasks/repo';
import { speechAvailability, startListening, type SpeechSession } from '@/features/voice/speech';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { confirm } from '@/lib/confirm';
import { formatInstant } from '@/lib/dates';
import { newId } from '@/lib/ids';
import { currencyOptions } from '@/lib/locale';
import { formatMoney, minorToMajorString, parseMoneyInput } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { fonts, radius, space } from '@/theme/tokens';

const EXAMPLES = [
  'Quote Sarah $750 for branding and remind me Friday at 10',
  'Remind me to call John tomorrow at 9',
  'Invoice Mark 3 hours at $80 for consulting',
  'Add Priya from Northwind',
  'Who owes me money?',
  'Write a payment reminder for Sarah',
];

type Phase = 'compose' | 'review' | 'done';

export default function Capture() {
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const today = useToday();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  const [phase, setPhase] = useState<Phase>('compose');
  const [text, setText] = useState('');
  const [source, setSource] = useState<'text' | 'voice'>('text');
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [included, setIncluded] = useState<boolean[]>([]);
  const [candidates, setCandidates] = useState<Record<string, Candidate[]>>({});
  const [fallback, setFallback] = useState<string | null>(null);
  const [result, setResult] = useState<ConfirmResult | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<number, string>>({});
  const idempotencyKey = useRef(newId());

  // ---- Voice -------------------------------------------------------------------------
  const voice = useMemo(() => speechAvailability(), []);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const session = useRef<SpeechSession | null>(null);
  useEffect(() => () => session.current?.abort(), []);

  const toggleVoice = async () => {
    setVoiceError(null);
    if (listening) {
      session.current?.stop();
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const s = await startListening(ws.locale, {
      onPartial: (t) => setText(t),
      onFinal: (t) => {
        setText(t);
        setSource('voice');
      },
      onError: (m) => setVoiceError(m),
      onEnd: () => {
        setListening(false);
        session.current = null;
      },
    });
    if (s) {
      session.current = s;
      setListening(true);
    }
  };

  // ---- Parse → preview ---------------------------------------------------------------
  const [review, reviewing] = useAction(async () => {
    session.current?.stop();
    const input = text.trim();
    if (!input) return;
    const parsed = await parseWithProviders(input, { currency: ws.currency, timezone: ws.timezone });
    const resolved = await resolveProposal(db, ws.id, parsed.proposal);
    idempotencyKey.current = newId();
    setFallback(parsed.fallbackReason);
    setProposal(resolved.proposal);
    setCandidates(resolved.candidates);
    setIncluded(resolved.proposal.actions.map(() => true));
    setFieldErrors({});
    setPhase('review');
  });

  const update = (i: number, next: ProposedAction) => setProposal((p) => (p ? { ...p, actions: p.actions.map((a, j) => (j === i ? next : a)) } : p));

  const selected = proposal ? proposal.actions.filter((_, i) => included[i]) : [];
  const writes = selected.filter(isWriteAction);
  const emailAction = selected.find((a): a is Extract<ProposedAction, { type: 'draft_email' }> => a.type === 'draft_email');
  const hasErrors = Object.keys(fieldErrors).length > 0;

  // ---- Confirm -----------------------------------------------------------------------
  const [commit, committing] = useAction(async () => {
    if (!proposal) return;
    const final: Proposal = { ...proposal, actions: selected };
    let created: ConfirmResult | null = null;
    if (writes.length) {
      created = await confirmProposal(db, ws, { idempotencyKey: idempotencyKey.current, inputText: text, source, proposal: final, storeInput: settings.storeAssistantHistory, today });
      // Schedule reminders for new tasks (after the transaction committed).
      const tasks = created.created.filter((c) => c.type === 'task');
      if (tasks.length) {
        let perm = await reminderPermission();
        const anyReminder = final.actions.some((a) => a.type === 'create_task' && a.reminder_at);
        if (anyReminder && perm === 'undetermined') {
          const go = await confirm({ title: 'Allow reminders?', message: 'Reminders are scheduled on this device only. Your phone will ask for permission next.', confirmLabel: 'Continue' });
          if (go) perm = await requestReminderPermission();
        }
        if (perm === 'granted') {
          for (const c of tasks) {
            const t = await getTask(db, c.id);
            if (t) await scheduleReminder(db, t);
          }
        }
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    if (emailAction) {
      const customerId = emailAction.customer?.kind === 'existing' ? emailAction.customer.id : created?.created.find((c) => c.type === 'customer' && emailAction.customer?.name === c.label)?.id;
      router.replace({ pathname: '/email', params: { template: emailAction.template, customerId: customerId ?? '' } });
      return;
    }
    if (created) {
      setResult(created);
      setPhase('done');
    } else {
      router.back();
    }
  }, `Couldn't save`);

  const cancel = async () => {
    session.current?.abort();
    if (phase === 'review' && proposal) {
      await recordCancelled(db, ws, { idempotencyKey: idempotencyKey.current, inputText: text, source, proposal, storeInput: settings.storeAssistantHistory }).catch(() => {});
    }
    router.back();
  };

  const [undo, undoing] = useAction(async () => {
    if (!result) return;
    const ok = await confirm({ title: 'Undo this capture?', message: 'The records it just created will be removed.', confirmLabel: 'Undo', destructive: true });
    if (!ok) return;
    const out = await undoCapture(db, ws, result.requestId, result.created);
    await Promise.all(out.notificationIds.map(cancelReminder));
    router.back();
  });

  // ---- Render ------------------------------------------------------------------------
  return (
    <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel={phase === 'done' ? 'Close' : 'Cancel'} onPress={phase === 'done' ? () => router.back() : cancel} hitSlop={12} style={styles.topBtn}>
          <Text variant="bodyStrong" color="primary">{phase === 'done' ? 'Close' : 'Cancel'}</Text>
        </Pressable>
        <Text variant="heading" accessibilityRole="header">{phase === 'compose' ? 'Capture' : phase === 'review' ? 'Review' : 'Saved'}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Capture history" onPress={() => router.push('/history')} hitSlop={12} style={[styles.topBtn, { alignItems: 'flex-end' }]}>
          <Icon name="time-outline" size={22} color="textMuted" />
        </Pressable>
      </View>

      {phase === 'compose' && (
        <>
          <ScrollView style={styles.flex} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <View style={[styles.composer, { backgroundColor: colors.surface, borderColor: listening ? colors.accent : colors.border }]}>
              <TextInput
                value={text}
                onChangeText={(t) => {
                  setText(t);
                  setSource('text');
                }}
                placeholder="What do you need? e.g. “Quote Sarah $750 for branding and remind me Friday at 10”"
                placeholderTextColor={colors.textSubtle}
                multiline
                autoFocus
                style={[styles.input, { color: colors.text }]}
                accessibilityLabel="Instruction"
                accessibilityHint="Type or dictate a request, then review it before anything is saved"
                maxFontSizeMultiplier={1.6}
              />
              <View style={styles.composerFooter}>
                <Text variant="caption" color="textSubtle" style={styles.flex}>
                  {listening ? (voice.onDevice ? 'Listening · on-device' : "Listening · your device's speech service may process audio") : 'Nothing is saved until you confirm.'}
                </Text>
                {voice.available ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={listening ? 'Stop listening' : 'Speak your request'}
                    onPress={toggleVoice}
                    style={[styles.mic, { backgroundColor: listening ? colors.accent : colors.primarySoft }]}
                  >
                    <Icon name={listening ? 'stop' : 'mic'} size={22} color={listening ? 'onAccent' : 'onPrimarySoft'} />
                  </Pressable>
                ) : null}
              </View>
            </View>
            {voiceError ? <Banner tone="warning" icon="mic-off-outline" title="Voice capture" message={voiceError} /> : null}
            {!voice.available ? <Text variant="caption" color="textMuted">{voice.reason}</Text> : null}
            <Text variant="overline" color="textMuted">Try</Text>
            <View style={styles.examples}>
              {EXAMPLES.map((e) => (
                <Pressable key={e} accessibilityRole="button" accessibilityLabel={`Use example: ${e}`} onPress={() => { setText(e); setSource('text'); }} style={[styles.example, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text variant="callout">{e}</Text>
                </Pressable>
              ))}
            </View>
            <Text variant="caption" color="textMuted">
              Capture runs on your device with Opero’s built-in parser — no AI service, works offline. You’ll always see a preview first.
            </Text>
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: insets.bottom + space.md, borderTopColor: colors.border }]}>
            <Button title="Review" icon="arrow-forward" size="lg" fullWidth disabled={!text.trim()} loading={reviewing} onPress={review} />
          </View>
        </>
      )}

      {phase === 'review' && proposal && (
        <>
          <ScrollView style={styles.flex} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <Card style={{ gap: space.xs }}>
              <Text variant="overline" color="textMuted">{source === 'voice' ? 'You said' : 'You wrote'}</Text>
              <Text variant="body">“{text.trim()}”</Text>
              <Pressable accessibilityRole="button" onPress={() => setPhase('compose')} hitSlop={8}>
                <Text variant="subheading" color="primary">Edit text</Text>
              </Pressable>
            </Card>
            {fallback ? <Banner tone="info" icon="cloud-offline-outline" title="Offline parser used" message={fallback} /> : null}
            {proposal.clarification_question ? <Banner tone="warning" icon="help-circle-outline" title="Needs your input" message={proposal.clarification_question} /> : null}

            {Object.entries(candidates).map(([name, list]) =>
              proposal.actions.some((a) => 'customer' in a && a.customer?.kind === 'unresolved' && a.customer.name === name) ? (
                <Group key={name} title={`Which ${name}?`}>
                  {list.map((c) => (
                    <ListRow key={c.id} icon="person-outline" title={c.name} subtitle={c.company} onPress={() => setProposal((p) => (p ? chooseCandidate(p, name, c) : p))} />
                  ))}
                </Group>
              ) : null,
            )}

            {proposal.actions.length === 0 ? (
              <Card style={{ gap: space.md }}>
                <Text variant="heading">Nothing to do yet</Text>
                <Text variant="callout" color="textMuted">Rephrase your request, or create it manually:</Text>
                <View style={styles.manualRow}>
                  <Button title="Quote" size="sm" variant="secondary" onPress={() => router.replace('/(tabs)/documents')} />
                  <Button title="Task" size="sm" variant="secondary" onPress={() => router.replace('/tasks/edit')} />
                  <Button title="Customer" size="sm" variant="secondary" onPress={() => router.replace('/customers/edit')} />
                </View>
              </Card>
            ) : (
              proposal.actions.map((a, i) => (
                <ActionCard
                  key={i}
                  action={a}
                  included={!!included[i]}
                  onToggle={(v) => setIncluded((arr) => arr.map((x, j) => (j === i ? v : x)))}
                  onChange={(next) => update(i, next)}
                  onError={(msg) => setFieldErrors((e) => {
                    const n = { ...e };
                    if (msg) n[i] = msg;
                    else delete n[i];
                    return n;
                  })}
                  today={today}
                />
              ))
            )}

            {proposal.assumptions.length ? (
              <View style={{ gap: space.xs }}>
                <Text variant="overline" color="textMuted">Please check</Text>
                {proposal.assumptions.map((s) => (
                  <View key={s} style={styles.assumption}>
                    <Icon name="information-circle-outline" size={16} color="textMuted" />
                    <Text variant="callout" color="textMuted" style={styles.flex}>{s}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: insets.bottom + space.md, borderTopColor: colors.border }]}>
            {selected.length > 0 ? (
              <Button
                title={writes.length ? `Confirm ${writes.length} ${writes.length === 1 ? 'action' : 'actions'}` : emailAction ? 'Open email draft' : 'Done'}
                icon="checkmark"
                size="lg"
                fullWidth
                loading={committing}
                disabled={hasErrors || selected.some((a) => 'customer' in a && a.customer?.kind === 'unresolved')}
                onPress={commit}
              />
            ) : (
              <Button title="Back to edit" variant="secondary" size="lg" fullWidth onPress={() => setPhase('compose')} />
            )}
          </View>
        </>
      )}

      {phase === 'done' && result && (
        <>
          <ScrollView style={styles.flex} contentContainerStyle={styles.body}>
            <View style={styles.success}>
              <View style={[styles.successIcon, { backgroundColor: colors.successSoft }]}>
                <Icon name="checkmark" size={30} color="success" />
              </View>
              <Text variant="title" align="center">Handled.</Text>
              <Text variant="callout" color="textMuted" align="center">{result.replayed ? 'Already saved — nothing was duplicated.' : `Saved ${result.created.length} ${result.created.length === 1 ? 'record' : 'records'}.`}</Text>
            </View>
            <Group>
              {result.created.map((c) => (
                <ListRow
                  key={c.id}
                  icon={c.type === 'customer' ? 'person-outline' : c.type === 'task' ? 'checkbox-outline' : c.type === 'note' ? 'document-outline' : c.type === 'quote' ? 'document-text-outline' : 'receipt-outline'}
                  title={c.label}
                  subtitle={c.type === 'quote' || c.type === 'invoice' ? 'Draft — open to review and issue' : c.type.charAt(0).toUpperCase() + c.type.slice(1)}
                  onPress={() => router.replace(c.href as never)}
                />
              ))}
            </Group>
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: insets.bottom + space.md, borderTopColor: colors.border }]}>
            <Button title="Capture another" size="lg" fullWidth onPress={() => { setText(''); setProposal(null); setResult(null); setPhase('compose'); }} />
            <Button title="Undo" variant="ghost" fullWidth loading={undoing} onPress={undo} />
          </View>
        </>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Editable action previews
// ---------------------------------------------------------------------------

function ActionCard({ action, included, onToggle, onChange, onError, today }: {
  action: ProposedAction; included: boolean; onToggle: (v: boolean) => void; onChange: (a: ProposedAction) => void; onError: (msg: string | null) => void; today: string;
}) {
  const { colors } = useTheme();
  const ws = useWorkspace();
  const readOnly = !isWriteAction(action);
  return (
    <Card style={[{ gap: space.md }, !included && { opacity: 0.55 }]}>
      <View style={styles.cardHead}>
        <Tag label={ACTION_LABEL[action.type]} tone="onPrimarySoft" bg="primarySoft" />
        <View style={styles.flex} />
        {!readOnly ? (
          <Switch
            value={included}
            onValueChange={onToggle}
            trackColor={{ true: colors.primary, false: colors.borderStrong }}
            accessibilityLabel={`Include ${ACTION_LABEL[action.type]}`}
          />
        ) : null}
      </View>
      {included ? <ActionFields action={action} onChange={onChange} onError={onError} today={today} /> : <Text variant="callout" color="textMuted">Won’t be saved.</Text>}
      {action.type === 'create_task' && included && action.due_at ? (
        <Text variant="caption" color="textMuted">{formatInstant(action.due_at, ws.timezone, ws.locale, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })} ({ws.timezone.replace(/_/g, ' ')})</Text>
      ) : null}
    </Card>
  );
}

function CustomerPicker({ value, onChange }: { value: CustomerRef | null; onChange: (r: CustomerRef | null) => void }) {
  const db = useDb();
  const ws = useWorkspace();
  const list = useLiveQuery(() => listCustomers(db, ws.id), ['customers'], [db, ws.id]);
  const options = [
    ...(value?.kind === 'new' ? [{ value: `new:${value.ref}`, label: `${value.name} (new customer)` }] : []),
    { value: '', label: 'No customer' },
    ...(list.data ?? []).map((c) => ({ value: c.id, label: c.name, description: c.company })),
  ];
  const current = !value ? '' : value.kind === 'existing' ? value.id : value.kind === 'new' ? `new:${value.ref}` : null;
  return (
    <SelectField
      label="Customer"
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

function ActionFields({ action, onChange, onError, today }: { action: ProposedAction; onChange: (a: ProposedAction) => void; onError: (msg: string | null) => void; today: string }) {
  const ws = useWorkspace();
  const db = useDb();
  const [amountText, setAmountText] = useState(() =>
    action.type === 'create_quote_draft' || action.type === 'create_invoice_draft' ? minorToMajorString(action.items[0]?.unit_price_minor ?? 0, action.currency) : '',
  );

  switch (action.type) {
    case 'create_customer':
      return (
        <>
          <TextField label="Name" value={action.name} onChangeText={(name) => onChange({ ...action, name })} />
          <TextField label="Company" optional value={action.company ?? ''} onChangeText={(company) => onChange({ ...action, company: company || null })} />
          <TextField label="Email" optional value={action.email ?? ''} keyboardType="email-address" autoCapitalize="none" onChangeText={(email) => {
            const v = email.trim();
            onError(v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Invalid email' : null);
            onChange({ ...action, email: v || null });
          }} hint="Left blank unless you add it — Opero never guesses contact details." />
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
              <Text variant="body" style={styles.flex}>Remind me at the due time</Text>
              <Switch value={!!action.reminder_at} onValueChange={(v) => onChange({ ...action, reminder_at: v ? action.due_at : null })} accessibilityLabel="Reminder" />
            </View>
          ) : null}
        </>
      );
    case 'create_quote_draft':
    case 'create_invoice_draft': {
      const item = action.items[0]!;
      return (
        <>
          <CustomerPicker value={action.customer} onChange={(customer) => onChange({ ...action, customer })} />
          <TextField label="Description" value={item.description} onChangeText={(description) => onChange({ ...action, title: description, items: [{ ...item, description }, ...action.items.slice(1)] })} />
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <View style={{ flex: 1.3 }}>
              <TextField
                label={item.quantity_milli !== 1000 ? 'Unit price' : 'Amount'}
                value={amountText}
                keyboardType="decimal-pad"
                onChangeText={(t) => {
                  setAmountText(t);
                  const v = parseMoneyInput(t, action.currency);
                  onError(v === null || v < 0 ? 'Enter a valid amount' : null);
                  if (v !== null && v >= 0) onChange({ ...action, items: [{ ...item, unit_price_minor: v }, ...action.items.slice(1)] });
                }}
              />
            </View>
            <View style={{ flex: 1 }}>
              <SelectField label="Currency" value={action.currency} options={currencyOptions(action.currency)} searchable onChange={(currency) => {
                const v = parseMoneyInput(amountText, currency);
                if (v !== null) onChange({ ...action, currency, items: [{ ...item, unit_price_minor: v }, ...action.items.slice(1)] });
                else onChange({ ...action, currency });
              }} />
            </View>
          </View>
          {item.quantity_milli !== 1000 ? <Text variant="caption" color="textMuted">Quantity {item.quantity_milli / 1000} · total {formatMoney(Math.round((item.quantity_milli * item.unit_price_minor) / 1000), action.currency, ws.locale)}</Text> : null}
          <Text variant="caption" color="textMuted">Saved as a draft — totals and tax are calculated when you open it. Nothing is sent.</Text>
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
      return (
        <>
          <Text variant="body">
            {{ follow_up: 'A follow-up email', quote_delivery: 'An email to send a quote', invoice_reminder: 'A polite payment reminder', thank_you: 'A thank-you email' }[action.template]}
            {action.customer ? ` for ${action.customer.name}` : ''}, using only details from your records.
          </Text>
          <CustomerPicker value={action.customer} onChange={(customer) => onChange({ ...action, customer })} />
          <Text variant="caption" color="textMuted">You’ll edit it next, then copy or share it yourself. Opero never sends email.</Text>
        </>
      );
    case 'search_records':
      return <SearchPreview kind={action.kind} query={action.query} today={today} db={db} />;
  }
}

function SearchPreview({ kind, query, today, db }: { kind: 'outstanding' | 'text'; query: string; today: string; db: ReturnType<typeof useDb> }) {
  const ws = useWorkspace();
  const q = useLiveQuery(async () => {
    if (kind === 'outstanding') {
      const [totals, open] = await Promise.all([receivablesByCurrency(db, ws.id, today), listDocuments(db, ws.id, { type: 'invoice', filter: 'open', today })]);
      return { totals, open, results: [] as SearchResult[] };
    }
    return { totals: [], open: [], results: await searchRecords(db, ws.id, query, { limit: 10 }) };
  }, ['documents', 'payment_records', 'customers', 'tasks', 'customer_notes'], [kind, query, today]);
  if (!q.data) return null;
  if (kind === 'outstanding') {
    if (!q.data.open.length) return <Text variant="body">No one owes you money right now — no open invoices.</Text>;
    return (
      <View style={{ gap: space.sm }}>
        {q.data.totals.map((t) => (
          <Text key={t.currency} variant="heading" tabular>{formatMoney(t.outstanding, t.currency, ws.locale)} across {t.count} {t.count === 1 ? 'invoice' : 'invoices'}</Text>
        ))}
        {q.data.open.map((d) => (
          <ListRow key={d.id} title={d.customer_name ?? 'No customer'} subtitle={d.number} meta={formatMoney(d.total_minor - d.paid_minor, d.currency, ws.locale)} onPress={() => router.replace(`/documents/${d.id}`)} />
        ))}
        <Text variant="caption" color="textMuted">From your issued invoices and recorded payments.</Text>
      </View>
    );
  }
  if (!q.data.results.length) return <Text variant="body">No records match “{query}”.</Text>;
  return (
    <View>
      {q.data.results.map((r) => (
        <ListRow key={`${r.kind}-${r.id}`} title={r.title} subtitle={r.snippet} onPress={() => router.replace((r.kind === 'customer' || r.kind === 'note' ? `/customers/${r.target}` : r.kind === 'task' ? `/tasks/${r.target}` : `/documents/${r.target}`) as never)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingVertical: space.sm },
  topBtn: { minWidth: 64, minHeight: 44, justifyContent: 'center' },
  body: { padding: space.lg, gap: space.lg, paddingBottom: space.xxxl },
  composer: { borderWidth: 1.5, borderRadius: radius.xl, padding: space.lg, gap: space.md },
  input: { fontFamily: fonts.regular, fontSize: 19, lineHeight: 27, minHeight: 120, textAlignVertical: 'top' },
  composerFooter: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  mic: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  examples: { gap: space.sm },
  example: { paddingHorizontal: space.md, paddingVertical: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, gap: space.sm },
  cardHead: { flexDirection: 'row', alignItems: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  assumption: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  manualRow: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  success: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
  successIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
});
