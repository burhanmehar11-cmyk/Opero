import * as Clipboard from 'expo-clipboard';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, Linking, Share, View } from 'react-native';

import { Button } from '@/components/button';
import { HeaderAction, InfoNote, PageHeader, SummaryRow } from '@/components/ledger';
import { QrCode } from '@/components/qr-code';
import { Screen } from '@/components/screen';
import { EmptyState, LoadingState } from '@/components/states';
import { Text } from '@/components/text';
import { deriveState, getDocument, parseSnapshot, typeLabel, type CustomerSnapshot } from '@/features/documents/repo';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { formatCode } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { scanColors } from '@/theme/palette';
import { radius, space } from '@/theme/tokens';

/**
 * Shows the owner's own payment link as a large QR code so a customer can scan it on the
 * spot, plus copy/share. Opero never processes the payment — record it once it arrives.
 */
export default function PayScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const q = useLiveQuery(async () => {
    const d = await getDocument(db, id);
    return d && d.workspace_id === ws.id ? d : null;
  }, ['documents', 'payment_records'], [db, id, ws.id]);

  if (q.loading) return <LoadingState />;
  const doc = q.data;
  if (!doc || !doc.payment_link) {
    return <Screen><EmptyState icon="qr-code-outline" title="No payment link" message="Add your payment link in Documents & numbering, then create a new invoice." action="Back" onAction={() => router.back()} /></Screen>;
  }
  const link = doc.payment_link;
  const s = deriveState(doc, today);
  const amount = doc.type === 'quote' ? doc.deposit_minor : s.depositDue > 0 ? s.depositDue : s.balance;
  const amountLabel = doc.type === 'quote' ? 'Deposit to confirm' : s.depositDue > 0 ? 'Deposit due now' : 'Balance due';
  const customer = parseSnapshot<CustomerSnapshot>(doc.customer_snapshot);
  const message = `${typeLabel(doc.type)} ${doc.number ?? ''} — ${amountLabel.toLowerCase()}: ${formatCode(amount, doc.currency, ws.locale)}\nPay online: ${link}\nPlease use ${doc.number ?? 'the document number'} as the reference. Thank you!\n${ws.name}`;

  const copy = async () => {
    await Clipboard.setStringAsync(link);
    Alert.alert('Link copied');
  };

  return (
    <Screen footer={
      <>
        <Button title="Share payment message" icon="share-outline" size="lg" fullWidth onPress={() => Share.share({ message })} />
        <Button title="Record payment" variant="link" fullWidth onPress={() => router.replace({ pathname: '/documents/payment', params: { documentId: doc.id } })} />
      </>
    }>
      <Stack.Screen options={{ headerRight: () => <HeaderAction label="Copy link" onPress={copy} /> }} />
      <PageHeader title="Pay online" subtitle={[customer?.name, `${typeLabel(doc.type)} ${doc.number ?? ''}`].filter(Boolean).join(' · ')} />
      <View style={{ alignItems: 'center', gap: space.md }}>
        <View style={{ padding: space.md, borderRadius: radius.lg, backgroundColor: scanColors.light }}>
          <QrCode value={link} size={232} />
        </View>
        <Text variant="callout" color="textMuted" selectable style={{ textAlign: 'center' }} onPress={() => Linking.openURL(link)}>{link}</Text>
      </View>
      {amount > 0 ? <SummaryRow label={amountLabel} value={formatCode(amount, doc.currency, ws.locale)} strong /> : null}
      <InfoNote>The customer pays on your own payment page. Opero doesn’t see or move the money — record the payment here once it arrives.</InfoNote>
    </Screen>
  );
}
