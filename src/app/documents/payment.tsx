import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { DateField } from '@/components/date-time-field';
import { InfoNote, PageHeader, SummaryRow } from '@/components/ledger';
import { SelectField } from '@/components/option-sheet';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { maybeAskForRating } from '@/features/feedback/rate';
import { deriveState, getDocument, parseSnapshot, recordPayment, reversePayment, type CustomerSnapshot, type DocumentDetail } from '@/features/documents/repo';
import { useAction } from '@/hooks/use-action';
import { useToday } from '@/hooks/use-today';
import { formatLocalDate } from '@/lib/dates';
import { isAppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import { formatCode, parseMoneyInput } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { gutter, radius, space } from '@/theme/tokens';

const METHODS = ['Bank transfer', 'Card', 'Cash', 'Cheque', 'PayPal', 'Other'].map((m) => ({ value: m, label: m }));

/**
 * Record a payment received outside Opero — or, with `reverse`, correct a mistaken one.
 * The payment id is fixed when the sheet opens, so a second tap can't record twice.
 */
export default function RecordPayment() {
  const { documentId, reverse } = useLocalSearchParams<{ documentId: string; reverse?: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const paymentId = useRef(newId());
  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState<string | null>(today);
  const [method, setMethod] = useState<string | null>(null);
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getDocument(db, documentId).then(setDoc);
  }, [db, documentId]);

  const balance = doc ? deriveState(doc, today).balance : 0;
  const minor = doc ? parseMoneyInput(amount, doc.currency) : null;
  const after = minor !== null && minor > 0 ? balance - minor : null;
  const target = reverse ? doc?.payments.find((p) => p.id === reverse) : null;
  const who = parseSnapshot<CustomerSnapshot>(doc?.customer_snapshot ?? null)?.name ?? doc?.customer_name ?? 'the customer';

  const [save, saving] = useAction(async () => {
    if (!doc) return;
    setError(null);
    try {
      if (reverse) {
        await reversePayment(db, ws.id, reverse, reason);
      } else {
        if (minor === null || minor <= 0) return setError('Enter an amount greater than zero');
        if (minor > balance) return setError(`That’s more than the ${formatCode(balance, doc.currency, ws.locale)} still due`);
        await recordPayment(db, ws.id, doc.id, { amount_minor: minor, paid_on: paidOn ?? today, method, reference }, { id: paymentId.current });
      }
      router.back();
      if (!reverse) setTimeout(() => maybeAskForRating(db, ws.id, today).catch(() => {}), 1200);
    } catch (e) {
      // Keep everything the user typed; show the problem inline.
      if (isAppError(e) && (e.code === 'validation' || e.code === 'conflict')) return setError(e.message);
      throw e;
    }
  });

  const primary = reverse
    ? `Reverse ${target ? formatCode(target.amount_minor, doc!.currency, ws.locale) : 'payment'}`
    : minor && minor > 0 && doc ? `Record ${formatCode(minor, doc.currency, ws.locale)}` : 'Record payment';

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      <View style={styles.bar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={() => router.back()} hitSlop={12} style={styles.cancel}>
          <Text variant="bodyStrong" color="textMuted">Cancel</Text>
        </Pressable>
      </View>
      <Screen bottomInset={false} footer={<Button title={primary} size="lg" fullWidth loading={saving} disabled={!doc || (reverse ? !reason.trim() : false)} onPress={save} />}>
        <PageHeader
          overline={doc ? `Invoice ${doc.number}` : null}
          title={reverse ? 'Reverse payment' : 'Record payment'}
          subtitle={reverse ? 'Adds a linked correction. The original stays in the history.' : `Enter a payment already received from ${who}.`}
        />
        {doc ? (
          <View style={[styles.box, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <SummaryRow label="Current balance" value={formatCode(balance, doc.currency, ws.locale)} />
          </View>
        ) : null}
        {reverse ? (
          <>
            {target && doc ? (
              <View style={{ gap: space.xs }}>
                <SummaryRow label="Payment" value={formatCode(target.amount_minor, doc.currency, ws.locale)} />
                <SummaryRow label="Received" value={formatLocalDate(target.paid_on, ws.locale)} />
                {target.method ? <SummaryRow label="Method" value={target.method} /> : null}
              </View>
            ) : null}
            <TextField label="Reason" value={reason} onChangeText={setReason} placeholder="e.g. Entered twice by mistake" error={error} autoFocus />
          </>
        ) : (
          <>
            <TextField label={`Amount received${doc ? ` · ${doc.currency}` : ''}`} value={amount} onChangeText={(t) => { setAmount(t); setError(null); }} keyboardType="decimal-pad" error={error} autoFocus placeholder={doc ? formatCode(balance, doc.currency, ws.locale).replace(/^[A-Z]{3}\s?/, '') : ''} />
            <DateField label="Payment date" value={paidOn} onChange={setPaidOn} timezone={ws.timezone} locale={ws.locale} />
            <SelectField label="Method · optional" value={method} placeholder="Choose" options={METHODS} onChange={setMethod} />
            <TextField label="Reference" optional value={reference} onChangeText={setReference} placeholder="e.g. transfer ID" />
            {doc && after !== null && after >= 0 ? (
              <InfoNote>{`Balance after payment: ${formatCode(after, doc.currency, ws.locale)}${after === 0 ? ' — paid in full' : ''}`}</InfoNote>
            ) : null}
          </>
        )}
        <Text variant="caption" color="textMuted">Opero records payments you’ve already received. It doesn’t process payments.</Text>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: gutter, paddingVertical: space.xs },
  cancel: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  box: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: space.md },
});
