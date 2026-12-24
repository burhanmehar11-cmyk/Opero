import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Pressable, StyleSheet, View } from 'react-native';

import { BrandLogo } from '@/components/brand-logo';
import { Button } from '@/components/button';
import { useDocumentImage } from '@/components/document-image';
import { Icon } from '@/components/icon';
import { InfoNote, PageHeader, SectionTitle, SummaryRow, TextLink } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Banner, EmptyState, LoadingState } from '@/components/states';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { getCustomer } from '@/features/customers/repo';
import { createPdf, pdfExtras, previewHtml } from '@/features/documents/pdf';
import { businessSnapshot, deriveState, getDocument, markSent, parseSnapshot, typeLabel, type CustomerSnapshot } from '@/features/documents/repo';
import { logSendOpened } from '@/features/send/activity';
import { buildSendMessage, internationalDigits, sendSubject } from '@/features/send/message';
import { availableTargets, canAttachPdf, sendVia, TARGET_LABEL, type SendTarget } from '@/features/send/targets';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { formatCode } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { space } from '@/theme/tokens';

/**
 * Send a quote or invoice from your own WhatsApp, email or other app. Opero fills in the PDF
 * and a message; you press Send there. Coming back, Opero asks whether you sent it before
 * marking it as sent.
 */
export default function SendDocument() {
  const { documentId } = useLocalSearchParams<{ documentId: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const today = useToday();
  const { colors } = useTheme();

  const q = useLiveQuery(async () => {
    const doc = await getDocument(db, documentId);
    if (!doc || doc.workspace_id !== ws.id) return null;
    const snap = parseSnapshot<CustomerSnapshot>(doc.customer_snapshot);
    // Use the latest contact details when the customer record has them (the snapshot keeps the name on the PDF).
    const live = doc.customer_id ? await getCustomer(db, doc.customer_id) : null;
    const contact = { name: snap?.name ?? live?.name ?? null, phone: live?.phone || snap?.phone || null, email: live?.email || snap?.email || null };
    return { doc, snap, contact };
  }, ['documents', 'payment_records', 'customers'], [db, documentId, ws.id]);

  const [targets, setTargets] = useState<SendTarget[] | null>(null);
  useEffect(() => {
    availableTargets().then(setTargets, () => setTargets(['whatsapp', 'email', 'sms', 'more']));
  }, []);

  const data = q.data;
  const [format, setFormat] = useState<'pdf' | 'image'>('pdf');
  const image = useDocumentImage();
  const draft = useMemo(
    () => (data ? buildSendMessage(data.doc, data.snap ?? (data.contact.name ? { name: data.contact.name } : null), { businessName: ws.name, senderName: ws.owner_name, locale: ws.locale, today, attachment: format }) : ''),
    [data, ws.name, ws.owner_name, ws.locale, today, format],
  );
  const [edited, setEdited] = useState<string | null>(null);
  const message = edited ?? draft;

  // After handing off, ask "Did you send it?" when the user comes back to Opero.
  const [opened, setOpened] = useState<SendTarget | null>(null);
  const [askNow, setAskNow] = useState(false);
  const away = useRef(false);
  useEffect(() => {
    if (!opened) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') away.current = true;
      else if (away.current) setAskNow(true);
    });
    return () => sub.remove();
  }, [opened]);

  const [send] = useAction(async (target: SendTarget) => {
    if (!data) return;
    const { doc } = data;
    const outcome = await sendVia(target, {
      makeFile: async () => {
        const ctx = { doc, business: businessSnapshot(ws), customer: data.snap, locale: ws.locale, today, paper: settings.paper, ...(await pdfExtras(db, doc, settings)) };
        if (format === 'image') return { uri: await image.make(await previewHtml(ctx), `${typeLabel(doc.type)} ${doc.number ?? 'draft'}`), mime: 'image/png' as const };
        return { uri: await createPdf(ctx), mime: 'application/pdf' as const };
      },
      message,
      subject: sendSubject(doc, ws.name),
      phone: data.contact.phone,
      email: data.contact.email,
    });
    if (outcome === 'unavailable') {
      Alert.alert(`${TARGET_LABEL[target]} isn’t available`, 'Choose another app, or use “Slack & more apps”.');
      return;
    }
    if (outcome === 'cancelled') return;
    await logSendOpened(db, ws.id, doc, target);
    away.current = false;
    setAskNow(false);
    setOpened(target);
  }, `Couldn't open the app`);

  const [confirmSent, marking] = useAction(async () => {
    if (!data) return;
    if (data.doc.status === 'issued') await markSent(db, ws.id, data.doc.id);
    router.back();
  });

  if (q.loading) return <LoadingState />;
  if (!data) return <Screen><EmptyState icon="document-outline" title="Document not found" action="Back" onAction={() => router.back()} /></Screen>;

  const { doc, contact } = data;
  const noun = typeLabel(doc.type);
  const s = deriveState(doc, today);
  const name = contact.name?.replace(/^Sample · /, '') ?? null;
  const first = name?.split(/\s+/)[0] ?? 'your customer';
  const attach = canAttachPdf();
  const kind = format === 'image' ? 'Image' : 'PDF';
  const waChat = internationalDigits(contact.phone) ? `opens ${first}’s chat` : 'you pick the chat';
  const meta: Record<SendTarget, string> = {
    whatsapp: attach ? `${kind} + message · ${waChat}` : 'Message with payment link · you pick the chat',
    whatsapp_business: `${kind} + message · ${waChat}`,
    email: contact.email ? `${attach ? `${kind} attached` : 'Message only'} · to ${contact.email}` : `${attach ? `${kind} attached` : 'Message only'} · Gmail, Outlook or your mail app`,
    telegram: `${kind} + message · you pick the chat`,
    sms: contact.phone ? `Message with link · to ${contact.phone}` : 'Message with link · no PDF in texts',
    more: 'Opens the share menu: Slack, Drive, Outlook…',
  };
  const canMarkSent = doc.status === 'issued';

  return (
    <Screen
      footer={opened && canMarkSent ? (
        <>
          <Button title="Yes, mark as sent" size="lg" fullWidth loading={marking} onPress={confirmSent} />
          <Button title="Not yet" variant="link" fullWidth onPress={() => { setOpened(null); setAskNow(false); }} />
        </>
      ) : undefined}
    >
      <PageHeader title={`Send ${noun.toLowerCase()}`} subtitle={[`${noun} ${doc.number ?? ''}`.trim(), name].filter(Boolean).join(' · ')} />

      {opened ? (
        <Banner
          tone={askNow ? 'success' : 'info'}
          icon={askNow ? 'help-circle-outline' : 'open-outline'}
          title={canMarkSent ? 'Did you send it?' : `Opened in ${TARGET_LABEL[opened]}`}
          message={canMarkSent ? `If you pressed Send in ${TARGET_LABEL[opened]}, mark the ${noun.toLowerCase()} as sent. Opero never sends anything itself.` : 'Opero never sends anything itself — check it went in the app.'}
        />
      ) : null}

      <SummaryRow label={doc.type === 'invoice' ? (s.isOpen ? 'Balance due' : 'Total') : 'Quote total'} value={formatCode(doc.type === 'invoice' && s.isOpen ? s.balance : doc.total_minor, doc.currency, ws.locale)} strong />

      {attach ? (
        <View style={{ gap: space.xs }}>
          <SectionTitle title="Send as" />
          <Segmented value={format} onChange={(v) => { setFormat(v); setEdited(null); }} options={[{ value: 'pdf', label: 'PDF' }, { value: 'image', label: 'Image' }]} />
          {format === 'image' ? <Text variant="caption" color="textMuted">One picture of the whole {noun.toLowerCase()}, easy to open in any chat. Send the PDF when your customer needs it for their records.</Text> : null}
        </View>
      ) : null}

      <View>
        <SectionTitle title="Send with" />
        {targets === null ? <Text variant="callout" color="textMuted">Checking your apps…</Text> : targets.map((t, i) => (
          <Pressable
            key={t}
            accessibilityRole="button"
            accessibilityLabel={`Send with ${TARGET_LABEL[t]}. ${meta[t]}`}
            onPress={() => send(t)}
            style={({ pressed }) => [styles.row, i < targets.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }, pressed && { opacity: 0.6 }]}
          >
            <BrandLogo target={t} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">{TARGET_LABEL[t]}</Text>
              <Text variant="callout" color="textMuted" numberOfLines={2}>{meta[t]}</Text>
            </View>
            <Icon name="chevron-forward" size={16} color="textMuted" />
          </Pressable>
        ))}
      </View>

      {!contact.phone && !contact.email && doc.customer_id ? (
        <Banner tone="info" icon="information-circle-outline" title="No phone or email saved" message={`Add ${first}’s contact details to open their chat or fill in the email address.`} action="Edit customer" onAction={() => router.push({ pathname: '/customers/edit', params: { id: doc.customer_id ?? '' } })} />
      ) : null}
      {contact.phone && !internationalDigits(contact.phone) ? <Text variant="caption" color="textMuted">The phone number has no country code (like +44), so WhatsApp will ask you to pick the chat.</Text> : null}

      <TextField label="Message" value={message} onChangeText={setEdited} multiline style={{ minHeight: 180 }} />
      {doc.type === 'invoice' && s.isOpen && !doc.payment_link ? <InfoNote icon="link-outline">Add a payment link in Documents & numbering so new invoices include a pay-online link and QR code.</InfoNote> : null}
      {canMarkSent && !opened ? <TextLink label="Already sent it another way? Mark as sent" onPress={confirmSent} /> : null}
      <Text variant="caption" color="textMuted">Opero opens your own app with everything filled in — you press Send there. App names and logos belong to their owners.</Text>
      {image.element}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm + 2 },
});
