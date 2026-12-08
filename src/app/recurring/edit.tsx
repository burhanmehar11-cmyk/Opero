import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { DateField } from '@/components/date-time-field';
import { HeaderAction, InfoNote, PageHeader, SectionTitle, SummaryRow } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { EmptyState, LoadingState } from '@/components/states';
import { Text } from '@/components/text';
import { ProGate } from '@/components/pro-lock';
import { getDocument } from '@/features/documents/repo';
import { createRecurring, FREQUENCY_LABEL, occurrence, runDueRecurring, type Frequency } from '@/features/recurring/repo';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { formatLocalDate } from '@/lib/dates';
import { isAppError } from '@/lib/errors';
import { formatCode } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

const FREQUENCIES: Frequency[] = ['weekly', 'monthly', 'quarterly', 'yearly'];

/** Sets an issued invoice to repeat. Each occurrence becomes a draft for the owner to check and issue. */
export default function RepeatInvoice() {
  return <ProGate feature="recurring"><RepeatInvoiceScreen /></ProGate>;
}

function RepeatInvoiceScreen() {
  const { documentId } = useLocalSearchParams<{ documentId: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const q = useLiveQuery(() => getDocument(db, documentId), ['documents'], [db, documentId]);
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const doc = q.data;
  const firstDefault = (f: Frequency) => {
    if (!doc) return today;
    let k = 1;
    while (occurrence(doc.issue_date, f, k) < today) k++;
    return occurrence(doc.issue_date, f, k);
  };
  const startOn = start ?? firstDefault(frequency);

  const [save, saving] = useAction(async () => {
    setError(null);
    try {
      await createRecurring(db, ws.id, documentId, { frequency, startOn, endOn: end }, today);
      await runDueRecurring(db, ws, today);
      router.back();
    } catch (e) {
      if (isAppError(e) && (e.code === 'validation' || e.code === 'conflict')) return setError(e.message);
      throw e;
    }
  });

  if (q.loading) return <LoadingState />;
  if (!doc || doc.workspace_id !== ws.id) return <Screen><EmptyState icon="document-outline" title="Invoice not found" action="Back" onAction={() => router.back()} /></Screen>;

  const upcoming = [0, 1, 2].map((k) => occurrence(startOn, frequency, k)).filter((d) => !end || d <= end);

  return (
    <Screen footer={<Button title="Repeat invoice" size="lg" fullWidth loading={saving} onPress={save} />}>
      <Stack.Screen options={{ headerLeft: () => <HeaderAction label="Cancel" onPress={() => router.back()} /> }} />
      <PageHeader title="Repeat invoice" subtitle={`${doc.number} · ${doc.customer_name ?? 'No customer'} · ${formatCode(doc.total_minor, doc.currency, ws.locale)}`} />
      <View style={{ gap: space.sm }}>
        <SectionTitle title="How often" />
        <Segmented value={frequency} onChange={(f) => { setFrequency(f); setStart(null); }} options={FREQUENCIES.map((f) => ({ value: f, label: f === 'quarterly' ? '3 months' : FREQUENCY_LABEL[f] }))} />
      </View>
      <DateField label="First new draft" value={startOn} onChange={(v) => v && setStart(v)} timezone={ws.timezone} locale={ws.locale} />
      <DateField label="Stop after" optional value={end} onChange={setEnd} timezone={ws.timezone} locale={ws.locale} />
      {error ? <Text variant="callout" color="danger" accessibilityRole="alert">{error}</Text> : null}
      <View style={{ gap: space.sm }}>
        <SectionTitle title="Next drafts" />
        {upcoming.map((d) => <SummaryRow key={d} label={formatLocalDate(d, ws.locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} value={formatCode(doc.total_minor, doc.currency, ws.locale)} />)}
      </View>
      <InfoNote>On each date Opero copies this invoice into a new draft with fresh dates. Nothing is issued or sent until you check it — drafts appear on Today under “Drafts to finish”.</InfoNote>
    </Screen>
  );
}
