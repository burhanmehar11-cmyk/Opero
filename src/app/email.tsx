import * as Clipboard from 'expo-clipboard';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Linking, Share, View } from 'react-native';

import { Button } from '@/components/button';
import { SelectField } from '@/components/option-sheet';
import { HeaderAction, PageHeader } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Banner } from '@/components/states';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { getCustomer, listCustomers, type Customer } from '@/features/customers/repo';
import { buildEmail, TEMPLATE_LABEL, type EmailTemplate } from '@/features/documents/email-templates';
import { deriveState, getDocument, listDocuments, type DocumentDetail, type DocumentListItem } from '@/features/documents/repo';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

const TEMPLATES = Object.keys(TEMPLATE_LABEL) as EmailTemplate[];

export default function EmailDraft() {
  const params = useLocalSearchParams<{ template?: EmailTemplate; customerId?: string; documentId?: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const [template, setTemplate] = useState<EmailTemplate>(params.template && TEMPLATES.includes(params.template) ? params.template : 'follow_up');
  const [customerId, setCustomerId] = useState<string | null>(params.customerId || null);
  // undefined = pick automatically for the template; null = explicitly none.
  const [docChoice, setDocChoice] = useState<string | null | undefined>(params.documentId || undefined);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [doc, setDoc] = useState<DocumentDetail | null>(null);

  const customers = useLiveQuery(() => listCustomers(db, ws.id), ['customers'], [db, ws.id]);
  const docs = useLiveQuery(
    () => (customerId ? listDocuments(db, ws.id, { customerId, today }) : Promise.resolve([] as DocumentListItem[])),
    ['documents'],
    [db, ws.id, customerId, today],
  );

  // Pick the most relevant document for the template unless the user chose one.
  const autoDocumentId = useMemo(() => {
    const issued = (docs.data ?? []).filter((d) => d.status !== 'draft' && d.status !== 'void');
    const pick =
      template === 'invoice_reminder' ? issued.find((d) => d.type === 'invoice' && deriveState(d, today).isOpen)
      : template === 'quote_delivery' ? issued.find((d) => d.type === 'quote')
      : template === 'thank_you' ? issued.find((d) => d.type === 'invoice')
      : issued[0];
    return pick?.id ?? null;
  }, [docs.data, template, today]);
  const documentId = docChoice === undefined ? autoDocumentId : docChoice;

  useEffect(() => {
    (customerId ? getCustomer(db, customerId) : Promise.resolve(null)).then(setCustomer);
  }, [db, customerId]);
  useEffect(() => {
    (documentId ? getDocument(db, documentId) : Promise.resolve(null)).then(setDoc);
  }, [db, documentId]);

  // Built only from verified records; regenerated when inputs change, user edits kept otherwise.
  const draft = useMemo(() => {
    const st = doc ? deriveState(doc, today) : null;
    return buildEmail(template, {
      businessName: ws.name,
      senderName: ws.owner_name,
      customerName: customer?.name.replace(/^Sample · /, '') ?? null,
      locale: ws.locale,
      paymentInstructions: doc?.payment_instructions ?? ws.payment_instructions,
      paymentLink: doc?.payment_link ?? null,
      document: doc && st ? { type: doc.type, number: doc.number, currency: doc.currency, total_minor: doc.total_minor, balance_minor: st.balance, due_date: doc.due_date, isOverdue: st.isOverdue, title: doc.title } : null,
    });
  }, [template, customer, doc, ws, today]);
  const signature = `${template}|${customer?.id ?? ''}|${doc?.id ?? ''}|${doc?.version ?? ''}`;
  const [edits, setEdits] = useState<{ sig: string; subject: string; body: string } | null>(null);
  const subject = edits?.sig === signature ? edits.subject : draft.subject;
  const body = edits?.sig === signature ? edits.body : draft.body;
  const omitted = draft.omitted;
  const setSubject = (v: string) => setEdits({ sig: signature, subject: v, body });
  const setBody = (v: string) => setEdits({ sig: signature, subject, body: v });

  const docOptions = useMemo(
    () => [{ value: '', label: 'No document' }, ...(docs.data ?? []).filter((d) => d.status !== 'draft').map((d) => ({ value: d.id, label: `${d.type === 'quote' ? 'Quote' : 'Invoice'} ${d.number}`, description: d.title }))],
    [docs.data],
  );

  const copy = async () => {
    await Clipboard.setStringAsync(`Subject: ${subject}\n\n${body}`);
    Alert.alert('Copied', 'Paste it into your email app.');
  };
  const share = () => Share.share({ title: subject, message: body });
  const openMail = async () => {
    const url = `mailto:${encodeURIComponent(customer?.email ?? '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    if (await Linking.canOpenURL(url)) await Linking.openURL(url);
    else Alert.alert('No email app', 'Copy the draft instead.');
  };

  return (
    <Screen footer={
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button title="Copy" icon="copy-outline" variant="secondary" style={{ flex: 1 }} onPress={copy} />
          <Button title="Share" icon="share-outline" variant="secondary" style={{ flex: 1 }} onPress={share} />
        </View>
        <Button title="Open in email app" icon="mail-outline" size="lg" fullWidth onPress={openMail} />
      </View>
    }>
      <Stack.Screen options={{ headerLeft: () => <HeaderAction label="Cancel" onPress={() => router.back()} /> }} />
      <PageHeader title={TEMPLATE_LABEL[template]} />
      <SelectField label="Template" value={template} options={TEMPLATES.map((t) => ({ value: t, label: TEMPLATE_LABEL[t] }))} onChange={setTemplate} />
      <SelectField label="Customer" value={customerId ?? ''} options={[{ value: '', label: 'No customer' }, ...(customers.data ?? []).map((c) => ({ value: c.id, label: c.name, description: c.email }))]} onChange={(v) => { setCustomerId(v || null); setDocChoice(undefined); }} searchable />
      {customerId ? <SelectField label="About" value={documentId ?? ''} options={docOptions} onChange={(v) => setDocChoice(v || null)} /> : null}
      {omitted.length ? <Banner tone="info" icon="information-circle-outline" title="Left out (not in your records)" message={omitted.join(', ')} /> : null}
      <TextField label="Subject" value={subject} onChangeText={setSubject} />
      <TextField label="Message" value={body} onChangeText={setBody} multiline style={{ minHeight: 260 }} />
      <Text variant="caption" color="textMuted">Opero never sends email for you. Review the draft, then send it from your own email app.</Text>
    </Screen>
  );
}
