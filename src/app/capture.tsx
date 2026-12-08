import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { InfoNote, LedgerRow, PageHeader } from '@/components/ledger';
import { Pulse } from '@/components/motion';
import { Segmented } from '@/components/segmented';
import { Banner } from '@/components/states';
import { Text } from '@/components/text';
import { confirmProposal, recordCancelled, undoCapture, type ConfirmResult } from '@/features/assistant/confirm';
import { AI_TIMEOUT_MS, GEMINI_PROVIDER_ID, geminiProvider, isAiConfigured } from '@/features/assistant/gemini-provider';
import { parseWithProviders } from '@/features/assistant/provider';
import { chooseCandidate, resolveProposal, type Candidate } from '@/features/assistant/resolve';
import { isWriteAction, type Proposal, type ProposedAction } from '@/features/assistant/schema';
import { cancelReminder, reminderPermission, requestReminderPermission, scheduleReminder } from '@/features/notifications/reminders';
import { getTask } from '@/features/tasks/repo';
import { speechAvailability, startListening, type SpeechSession } from '@/features/voice/speech';
import { useAction } from '@/hooks/use-action';
import { useToday } from '@/hooks/use-today';
import { confirm } from '@/lib/confirm';
import { newId } from '@/lib/ids';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { ActionCard } from '@/screens/capture/action-card';
import { useTheme } from '@/theme/theme-provider';
import { fonts, gutter, radius, space } from '@/theme/tokens';

const EXAMPLE = 'Quote Sarah Malik USD 750 for brand identity design and remind me Friday at 10 AM to follow up';
const MORE_EXAMPLES = ['Invoice Jun Park $1,200 for the website build', 'Remind me to call Omar tomorrow at 9', 'Who owes me money?', 'Write a payment reminder for Sarah'];

type Phase = 'compose' | 'review' | 'done';
type Mode = 'type' | 'record';

export default function Capture() {
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const today = useToday();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  const [phase, setPhase] = useState<Phase>('compose');
  const [mode, setMode] = useState<Mode>('type');
  const [text, setText] = useState('');
  const [source, setSource] = useState<'text' | 'voice'>('text');
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [candidates, setCandidates] = useState<Record<string, Candidate[]>>({});
  const [fallback, setFallback] = useState<string | null>(null);
  const [usedAi, setUsedAi] = useState(false);
  const aiReady = useMemo(() => isAiConfigured(), []);
  const [result, setResult] = useState<ConfirmResult | null>(null);
  const [reminderNote, setReminderNote] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<number, string>>({});
  const idempotencyKey = useRef(newId());

  // ---- Voice ---------------------------------------------------------------------------
  const voice = useMemo(() => speechAvailability(), []);
  const [listening, setListening] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState<number[]>(() => Array(28).fill(0));
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const session = useRef<SpeechSession | null>(null);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    return () => session.current?.abort();
  }, []);
  useEffect(() => {
    if (!listening) return;
    const started = Date.now();
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 250);
    return () => clearInterval(t);
  }, [listening]);

  const startRecording = async () => {
    setVoiceError(null);
    setElapsed(0);
    const s = await startListening(ws.locale, {
      onVolume: (v) => setLevels((l) => [...l.slice(1), Math.max(0, Math.min(1, (v + 2) / 12))]),
      onPartial: (t) => setText(t),
      onFinal: (t) => {
        setText(t);
        setSource('voice');
      },
      onError: (m) => setVoiceError(m),
      onEnd: () => {
        setListening(false);
        session.current = null;
        // Stop keeps the transcript as editable text.
        setMode('type');
      },
    });
    if (s) {
      session.current = s;
      setListening(true);
      if (settings.haptics) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };
  const stopRecording = () => session.current?.stop();

  // ---- Parse → review ------------------------------------------------------------------
  const [review, reviewing] = useAction(async () => {
    session.current?.stop();
    const input = text.trim();
    if (!input) return;
    const ai = settings.aiEnabled ? geminiProvider() : null;
    const parsed = await parseWithProviders(input, { currency: ws.currency, timezone: ws.timezone, locale: ws.locale }, ai, AI_TIMEOUT_MS);
    const resolved = await resolveProposal(db, ws.id, parsed.proposal);
    idempotencyKey.current = newId();
    setFallback(parsed.fallbackReason);
    setUsedAi(parsed.providerId === GEMINI_PROVIDER_ID);
    setProposal(resolved.proposal);
    setCandidates(resolved.candidates);
    setFieldErrors({});
    setPhase('review');
  });

  const actions = proposal?.actions ?? [];
  const writes = actions.filter(isWriteAction);
  const emailAction = actions.find((a): a is Extract<ProposedAction, { type: 'draft_email' }> => a.type === 'draft_email');
  const unresolved = actions.some((a) => 'customer' in a && a.customer?.kind === 'unresolved');
  const hasErrors = Object.keys(fieldErrors).length > 0;
  const customerNames = [...new Set(actions.flatMap((a) => ('customer' in a && a.customer && a.customer.kind !== 'unresolved' ? [a.customer.name.replace(/^Sample · /, '')] : a.type === 'create_customer' ? [a.name] : [])))];

  const [commit, committing] = useAction(async () => {
    if (!proposal) return;
    let created: ConfirmResult | null = null;
    if (writes.length) {
      created = await confirmProposal(db, ws, { idempotencyKey: idempotencyKey.current, inputText: text, source, proposal, storeInput: settings.storeAssistantHistory, today });
      // Reminders are scheduled after the records are safely committed.
      const tasks = created.created.filter((c) => c.type === 'task');
      const wantsReminder = proposal.actions.some((a) => a.type === 'create_task' && a.reminder_at);
      if (tasks.length && wantsReminder) {
        let perm = await reminderPermission();
        if (perm === 'undetermined') {
          const go = await confirm({ title: 'Allow reminders?', message: 'Opero schedules reminders on this device only. Your phone asks for permission next.', confirmLabel: 'Continue' });
          if (go) perm = await requestReminderPermission();
        }
        let scheduled = 0;
        if (perm === 'granted') {
          for (const c of tasks) {
            const t = await getTask(db, c.id);
            if (t && (await scheduleReminder(db, t))) scheduled++;
          }
        }
        setReminderNote(
          perm !== 'granted'
            ? 'Notifications are off, so no alert will appear. The task is saved and shows on Today.'
            : scheduled < tasks.filter((c) => c).length
              ? "A reminder couldn't be scheduled (its time may have passed). The task is saved."
              : null,
        );
      }
      if (settings.haptics) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    if (emailAction) {
      const customerId = emailAction.customer?.kind === 'existing' ? emailAction.customer.id : created?.created.find((c) => c.type === 'customer' && c.label === emailAction.customer?.name)?.id;
      router.replace({ pathname: '/email', params: { template: emailAction.template, customerId: customerId ?? '' } });
      return;
    }
    if (created) {
      setResult(created);
      setPhase('done');
      AccessibilityInfo.announceForAccessibility?.(`Saved ${created.created.length} records`);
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
    if (!(await confirm({ title: 'Undo this capture?', message: 'The records it just created will be removed.', confirmLabel: 'Undo', destructive: true }))) return;
    const out = await undoCapture(db, ws, result.requestId, result.created);
    await Promise.all(out.notificationIds.map(cancelReminder));
    router.back();
  });

  const primaryLabel = (() => {
    if (!writes.length) return emailAction ? 'Open email draft' : 'Done';
    const nouns = writes.map((a) => ({ create_customer: 'customer', create_task: 'task', create_quote_draft: 'quote', create_invoice_draft: 'invoice', create_note: 'note' } as Record<string, string>)[a.type]!);
    const unique = [...new Set(nouns)];
    if (writes.length <= 3 && unique.length === writes.length) return `Create ${unique.join(unique.length === 2 ? ' and ' : ', ').replace(/, ([^,]*)$/, ' and $1')}`;
    return `Create ${writes.length} records`;
  })();

  const mm = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;

  return (
    <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        {phase === 'review' ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Back to transcript" onPress={() => setPhase('compose')} hitSlop={12} style={styles.topBtn}>
            <Text variant="bodyStrong" color="textMuted">‹ Capture</Text>
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={phase === 'done' ? () => router.back() : cancel} hitSlop={12} style={styles.topBtn}>
            <Text variant="bodyStrong" color="textMuted">Close</Text>
          </Pressable>
        )}
        {phase === 'review' ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Cancel capture" onPress={cancel} hitSlop={12} style={[styles.topBtn, { alignItems: 'flex-end' }]}>
            <Text variant="bodyStrong" color="primary">Cancel</Text>
          </Pressable>
        ) : phase === 'compose' ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Capture history" onPress={() => router.push('/history')} hitSlop={12} style={[styles.topBtn, { alignItems: 'flex-end' }]}>
            <Text variant="bodyStrong" color="primary">History</Text>
          </Pressable>
        ) : <View />}
      </View>

      {phase === 'compose' && (
        <>
          <ScrollView style={styles.flex} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <PageHeader title="Capture" />
            <Segmented<Mode>
              value={mode}
              onChange={(m) => {
                if (listening) stopRecording();
                setMode(m);
              }}
              options={[{ value: 'type', label: 'Type' }, { value: 'record', label: 'Record' }]}
            />

            {mode === 'type' ? (
              <>
                <View style={[styles.composer, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
                  <TextInput
                    value={text}
                    onChangeText={(t) => {
                      setText(t);
                      setSource('text');
                    }}
                    placeholder="What did you agree? e.g. “Quote Sarah Malik USD 750 for brand identity design and remind me Friday at 10 AM to follow up.”"
                    placeholderTextColor={colors.textMuted}
                    multiline
                    autoFocus={!text}
                    style={[styles.input, { color: colors.text }]}
                    accessibilityLabel="Instruction"
                    accessibilityHint="Type a request, then review the proposed actions before anything is saved"
                    maxFontSizeMultiplier={1.6}
                  />
                </View>
                {!text ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Use example: ${EXAMPLE}`} onPress={() => setText(EXAMPLE)} style={styles.exampleLink}>
                    <Icon name="sparkles-outline" size={16} color="primary" />
                    <Text variant="subheading" color="primary">Try the example</Text>
                  </Pressable>
                ) : null}
                <View>
                  <Text variant="overline" color="textMuted" style={{ marginBottom: space.xs }}>Also try</Text>
                  {MORE_EXAMPLES.map((e, i) => (
                    <LedgerRow key={e} title={e} divider={i < MORE_EXAMPLES.length - 1} onPress={() => setText(e)} />
                  ))}
                </View>
                <InfoNote icon="shield-checkmark-outline">{settings.aiEnabled && aiReady ? 'Opero AI is on: your words are sent to Opero’s server to be understood. Nothing is saved until you review and confirm.' : 'Capture runs on this device with no AI service. Nothing is saved until you review and confirm.'}</InfoNote>
              </>
            ) : (
              <View style={{ gap: space.xl }}>
                {!voice.available ? (
                  <Banner tone="info" icon="mic-off-outline" title="Recording isn't available here" message={voice.reason ?? undefined} action="Type instead" onAction={() => setMode('type')} />
                ) : (
                  <>
                    <View style={styles.recordHead} accessible accessibilityLabel={listening ? `Recording, ${elapsed} seconds` : 'Not recording'} accessibilityLiveRegion="polite">
                      <Pulse active={listening}><Text variant="overline" color={listening ? 'danger' : 'textMuted'}>{listening ? '● Recording' : 'Ready'}</Text></Pulse>
                      <Text style={[styles.timer, { color: colors.text }]} maxFontSizeMultiplier={1.3}>{mm}</Text>
                    </View>
                    <Waveform levels={levels} active={listening && !reduceMotion} />
                    <View style={{ gap: space.xs }}>
                      <Text variant="overline" color="textMuted">Live transcript</Text>
                      <Text variant="display" accessibilityLiveRegion="polite">{text || (listening ? 'Listening…' : 'Tap Start recording and speak.')}</Text>
                    </View>
                    <Text variant="caption" color="textMuted">
                      {voice.onDevice ? 'Speech is recognised on this device.' : "Your phone's speech service (Apple or Google) may process the audio."} Opero never stores recordings.
                    </Text>
                  </>
                )}
                {voiceError ? (
                  <Banner tone="warning" icon="alert-circle-outline" title="Recording stopped" message={voiceError} action={/permission|Settings/i.test(voiceError) ? 'Settings' : undefined} onAction={() => Linking.openSettings()} />
                ) : null}
              </View>
            )}
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
            {mode === 'record' && voice.available ? (
              <>
                <Button title={listening ? 'Stop recording' : text ? 'Record again' : 'Start recording'} icon={listening ? 'stop' : 'mic'} size="lg" fullWidth onPress={listening ? stopRecording : startRecording} />
                <Button title="Switch to typing" variant="link" fullWidth onPress={() => { if (listening) stopRecording(); setMode('type'); }} />
              </>
            ) : (
              <Button title="Review actions" size="lg" fullWidth disabled={!text.trim()} loading={reviewing} onPress={review} />
            )}
          </View>
        </>
      )}

      {phase === 'review' && proposal && (
        <>
          <ScrollView style={styles.flex} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <PageHeader
              overline={`${actions.length} proposed ${actions.length === 1 ? 'action' : 'actions'}`}
              title="Review actions"
              subtitle={customerNames.length === 1 ? `For ${customerNames[0]}` : null}
            />
            {fallback ? <Banner tone="info" icon="cloud-offline-outline" title="Offline parser used" message={fallback} /> : null}
            {usedAi ? <InfoNote icon="sparkles-outline">Understood by Opero AI. Prices, names and dates were checked against what you said — review every detail before confirming.</InfoNote> : null}
            {proposal.clarification_question && (unresolved || !actions.length) ? (
              <Banner tone="warning" icon="help-circle-outline" title="One thing to check" message={proposal.clarification_question} />
            ) : null}

            {Object.entries(candidates).map(([name, list]) =>
              actions.some((a) => 'customer' in a && a.customer?.kind === 'unresolved' && a.customer.name === name) ? (
                <View key={name} style={[styles.choose, { borderColor: colors.warning, backgroundColor: colors.surface }]}>
                  <Text variant="bodyStrong">Which {name}?</Text>
                  {list.map((c, i) => (
                    <LedgerRow key={c.id} icon="person-outline" title={c.name} meta={c.company} divider={i < list.length - 1} onPress={() => setProposal((p) => (p ? chooseCandidate(p, name, c) : p))} />
                  ))}
                </View>
              ) : null,
            )}

            {actions.length === 0 ? (
              <View style={{ gap: space.md }}>
                <Text variant="body" color="textMuted">Rephrase it, or create it by hand:</Text>
                <View style={styles.manualRow}>
                  <Button title="Quote" size="sm" variant="secondary" onPress={() => router.replace('/(tabs)/documents')} />
                  <Button title="Task" size="sm" variant="secondary" onPress={() => router.replace('/tasks/edit')} />
                  <Button title="Customer" size="sm" variant="secondary" onPress={() => router.replace('/customers/edit')} />
                </View>
              </View>
            ) : (
              actions.map((a, i) => (
                <ActionCard
                  key={`${i}-${a.type}`}
                  action={a}
                  today={today}
                  onChange={(next) => setProposal((p) => (p ? { ...p, actions: p.actions.map((x, j) => (j === i ? next : x)) } : p))}
                  onRemove={() => setProposal((p) => (p ? { ...p, actions: p.actions.filter((_, j) => j !== i) } : p))}
                  onError={(msg) => setFieldErrors((e) => {
                    const n = { ...e };
                    if (msg) n[i] = msg;
                    else delete n[i];
                    return n;
                  })}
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

            <View style={{ gap: space.xs }}>
              <Text variant="heading">Your words</Text>
              <Text variant="body" color="textMuted">“{text.trim()}”</Text>
            </View>
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
            {Object.values(fieldErrors)[0] ? <Text variant="caption" color="danger" align="center" accessibilityRole="alert">{Object.values(fieldErrors)[0]}</Text> : null}
            {unresolved ? <Text variant="caption" color="warning" align="center">Choose the customer above to continue.</Text> : null}
            {actions.length ? (
              <Button title={primaryLabel} size="lg" fullWidth loading={committing} disabled={hasErrors || unresolved} onPress={commit} />
            ) : null}
            <Button title="Back to transcript" variant="link" fullWidth onPress={() => setPhase('compose')} />
          </View>
        </>
      )}

      {phase === 'done' && result && (
        <>
          <ScrollView style={styles.flex} contentContainerStyle={styles.body}>
            <View style={[styles.doneIcon, { backgroundColor: colors.primarySoft }]}>
              <Icon name="checkmark" size={28} color="onPrimarySoft" />
            </View>
            <PageHeader
              title="Handled."
              subtitle={result.replayed ? 'Already saved — nothing was duplicated.' : `Created ${result.created.length} ${result.created.length === 1 ? 'record' : 'records'}. Open one to keep going.`}
            />
            {reminderNote ? <Banner tone="warning" icon="notifications-off-outline" title="About the reminder" message={reminderNote} /> : null}
            <View>
              {result.created.map((c, i) => (
                <LedgerRow
                  key={c.id}
                  icon={c.type === 'customer' ? 'person-outline' : c.type === 'task' ? 'alarm-outline' : c.type === 'note' ? 'create-outline' : c.type === 'quote' ? 'document-text-outline' : 'receipt-outline'}
                  title={c.type === 'quote' ? 'Open quote' : c.type === 'invoice' ? 'Open invoice' : c.type === 'task' ? 'View task' : c.type === 'customer' ? 'View customer' : 'View note'}
                  meta={c.label}
                  divider={i < result.created.length - 1}
                  onPress={() => router.replace(c.href as never)}
                />
              ))}
            </View>
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
            <Button title="Capture another" size="lg" fullWidth onPress={() => { setText(''); setProposal(null); setResult(null); setReminderNote(null); setPhase('compose'); setMode('type'); }} />
            <Button title="Undo" variant="link" fullWidth loading={undoing} onPress={undo} />
          </View>
        </>
      )}
    </View>
  );
}

/** Bars driven by the real microphone level; static when Reduce Motion is on. */
function Waveform({ levels, active }: { levels: number[]; active: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={styles.wave} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {levels.map((l, i) => (
        <View key={i} style={{ width: 4, borderRadius: 2, height: 8 + (active ? l : 0.15 + 0.2 * Math.abs(Math.sin(i))) * 48, backgroundColor: colors.primary, opacity: active ? 0.55 + l * 0.45 : 0.35 }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: gutter, paddingVertical: space.xs },
  topBtn: { minWidth: 80, minHeight: 44, justifyContent: 'center' },
  body: { paddingHorizontal: gutter, paddingTop: space.sm, gap: space.xl, paddingBottom: space.xxxl },
  composer: { borderWidth: 1, borderRadius: radius.lg, padding: space.lg },
  input: { fontFamily: fonts.regular, fontSize: 19, lineHeight: 27, minHeight: 150, textAlignVertical: 'top' },
  exampleLink: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 36, marginTop: -space.sm },
  footer: { paddingHorizontal: gutter, paddingTop: space.md, gap: space.xs },
  recordHead: { alignItems: 'center', gap: space.xs, marginTop: space.md },
  timer: { fontFamily: fonts.bold, fontSize: 52, lineHeight: 60, fontVariant: ['tabular-nums'] },
  wave: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 64 },
  choose: { borderWidth: 1.5, borderRadius: radius.lg, padding: space.lg, gap: space.xs },
  assumption: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  manualRow: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  doneIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginTop: space.md },
});
