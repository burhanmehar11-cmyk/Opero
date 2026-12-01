import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { DateField } from '@/components/date-time-field';
import { SelectField } from '@/components/option-sheet';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { deriveState, getDocument, recordPayment, type DocumentDetail } from '@/features/documents/repo';
import { useAction } from '@/hooks/use-action';
import { useToday } from '@/hooks/use-today';
import { formatMoney, minorToMajorString, parseMoneyInput } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

const METHODS = ['Bank transfer', 'Card', 'Cash', 'Cheque', 'PayPal', 'Other'].map((m) => ({ value: m, label: m }));

export default function RecordPayment() {
  const { documentId } = useLocalSearchParams<{ documentId: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState<string | null>(today);
  const [method, setMethod] = useState<string | null>(null);
  const [reference, setReference] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getDocument(db, documentId).then((d) => {
      setDoc(d);
      if (d) setAmount(minorToMajorString(deriveState(d, today).balance, d.currency));
    });
  }, [db, documentId, today]);

  const balance = doc ? deriveState(doc, today).balance : 0;

  const [save, saving] = useAction(async () => {
    if (!doc) return;
    const minor = parseMoneyInput(amount, doc.currency);
    if (minor === null || minor <= 0) return setError('Enter an amount greater than zero');
    if (minor > balance) return setError(`The balance due is ${formatMoney(balance, doc.currency, ws.locale)}`);
    setError(null);
    await recordPayment(db, ws.id, doc.id, { amount_minor: minor, paid_on: paidOn ?? today, method, reference });
    router.back();
  });

  return (
    <Screen footer={<Button title="Record payment" size="lg" fullWidth loading={saving} disabled={!doc} onPress={save} />}>
      {doc ? (
        <Card style={{ gap: space.xs }}>
          <Text variant="overline" color="textMuted">Balance due on {doc.number}</Text>
          <Text variant="amount" tabular>{formatMoney(balance, doc.currency, ws.locale)}</Text>
        </Card>
      ) : null}
      <TextField label={`Amount received${doc ? ` (${doc.currency})` : ''}`} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" error={error} autoFocus />
      <DateField label="Date received" value={paidOn} onChange={setPaidOn} timezone={ws.timezone} locale={ws.locale} />
      <SelectField label="Method" value={method} placeholder="Choose (optional)" options={METHODS} onChange={setMethod} />
      <TextField label="Reference" optional value={reference} onChangeText={setReference} placeholder="e.g. transfer ID" />
      <Text variant="caption" color="textMuted">This records a payment you’ve already received. Opero doesn’t process payments.</Text>
    </Screen>
  );
}
