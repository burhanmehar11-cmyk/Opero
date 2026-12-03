import * as Clipboard from 'expo-clipboard';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Linking, Platform, Share, View } from 'react-native';

import { Button } from '@/components/button';
import { HeaderAction, PageHeader, SummaryRow } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Banner, EmptyState, LoadingState } from '@/components/states';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { buildChaseMessage, CHASE_LABEL, listChase, logReminder, smsUrl, whatsappUrl, type ChaseChannel } from '@/features/chase/repo';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { formatCode } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

/** Drafts a reminder and hands it to the user's own app. Nothing is sent by Opero. */
export default function Remind() {
  const { documentId } = useLocalSearchParams<{ documentId: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const q = useLiveQuery(async () => (await listChase(db, ws.id, today)).find((i) => i.doc.id === documentId) ?? null, ['documents', 'payment_records', 'customers'], [db, ws.id, today, documentId]);
  const item = q.data;
  const draft = useMemo(() => (item ? buildChaseMessage(item, { businessName: ws.name, senderName: ws.owner_name, locale: ws.locale }) : ''), [item, ws.name, ws.owner_name, ws.locale]);
  const [edited, setEdited] = useState<string | null>(null);
  const text = edited ?? draft;

  const [open] = useAction(async (channel: ChaseChannel) => {
    if (!item) return;
    if (channel === 'copy') {
      await Clipboard.setStringAsync(text);
    } else if (channel === 'share') {
      const r = await Share.share({ message: text });
      if (r.action === Share.dismissedAction) return;
    } else {
      const url =
        channel === 'whatsapp' ? whatsappUrl(item.customer.phone, text)
        : channel === 'sms' ? smsUrl(item.customer.phone ?? '', text, Platform.OS)
        : `mailto:${encodeURIComponent(item.customer.email ?? '')}?subject=${encodeURIComponent(`${item.doc.type === 'quote' ? 'Quote' : 'Invoice'} ${item.doc.number ?? ''}`)}&body=${encodeURIComponent(text)}`;
      try {
        await Linking.openURL(url);
      } catch {
        Alert.alert('App not available', 'Copy the message and send it another way.');
        return;
      }
    }
    await logReminder(db, ws.id, item.doc, channel);
    if (channel === 'copy') Alert.alert('Copied', 'Paste it into any chat or email.');
  }, `Couldn't open`);

  if (q.loading) return <LoadingState />;
  if (!item) return <Screen><EmptyState icon="checkmark-done-outline" title="Nothing to chase" message="This document no longer needs a reminder." action="Back" onAction={() => router.back()} /></Screen>;

  const name = item.customer.name?.replace(/^Sample · /, '') ?? 'Customer';
  const hasPhone = !!item.customer.phone;
  const primary: ChaseChannel = hasPhone ? 'whatsapp' : item.customer.email ? 'email' : 'share';
  const primaryLabel = { whatsapp: 'Open in WhatsApp', email: 'Open in email', share: 'Share message', sms: '', copy: '' }[primary];

  return (
    <Screen footer={
      <View style={{ gap: space.sm }}>
        <Button title={primaryLabel} size="lg" fullWidth onPress={() => open(primary)} />
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {hasPhone ? <Button title="SMS" icon="chatbubble-outline" variant="secondary" style={{ flex: 1 }} onPress={() => open('sms')} /> : null}
          {primary !== 'email' && item.customer.email ? <Button title="Email" icon="mail-outline" variant="secondary" style={{ flex: 1 }} onPress={() => open('email')} /> : null}
          {primary !== 'share' ? <Button title="Share" icon="share-outline" variant="secondary" style={{ flex: 1 }} onPress={() => open('share')} /> : null}
        </View>
      </View>
    }>
      <Stack.Screen options={{ headerRight: () => <HeaderAction label="Copy" onPress={() => open('copy')} /> }} />
      <PageHeader title={`Remind ${name.split(/\s+/)[0]}`} subtitle={`${CHASE_LABEL[item.reason]} · ${item.doc.type === 'quote' ? 'Quote' : 'Invoice'} ${item.doc.number ?? ''}`} />
      <SummaryRow label={item.reason === 'deposit_due' ? 'Deposit' : item.doc.type === 'quote' ? 'Quote' : 'Balance'} value={formatCode(item.amount, item.doc.currency, ws.locale)} strong />
      {!hasPhone && !item.customer.email ? <Banner tone="info" icon="information-circle-outline" title="No phone or email saved" message={`Add ${name}’s contact details to open WhatsApp, Messages or email directly.`} action="Edit customer" onAction={() => router.push({ pathname: '/customers/edit', params: { id: item.doc.customer_id ?? '' } })} /> : null}
      {hasPhone && !/^\s*(\+|00)/.test(item.customer.phone!) ? <Text variant="caption" color="textMuted">The phone number has no country code, so WhatsApp will ask you to pick the chat.</Text> : null}
      <TextField label="Message" value={text} onChangeText={setEdited} multiline style={{ minHeight: 200 }} />
      {item.doc.type === 'invoice' && !item.doc.payment_link ? <Text variant="caption" color="textMuted">Tip: add a payment link in Documents & numbering so new invoices include a pay-online link and QR code.</Text> : null}
      <Text variant="caption" color="textMuted">Opero never sends messages. Review the text, then send it from your own app.</Text>
    </Screen>
  );
}
