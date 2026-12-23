import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { Button } from '@/components/button';
import { PageHeader } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { EmptyState } from '@/components/states';
import { getCustomer, type Customer } from '@/features/customers/repo';
import { pdfExtras, previewHtml, sharePdf } from '@/features/documents/pdf';
import { businessSnapshot, customerSnapshot, getDocument, markSent, parseSnapshot, typeLabel, type CustomerSnapshot } from '@/features/documents/repo';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { confirm } from '@/lib/confirm';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

/**
 * The customer-facing document on white paper (also in dark mode), rendered by the same
 * HTML used for the PDF. Drafts are watermarked DRAFT.
 */
export default function PdfPreview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const today = useToday();
  const { colors } = useTheme();
  const [html, setHtml] = useState<string | null>(null);

  const q = useLiveQuery(async () => {
    const doc = await getDocument(db, id);
    if (!doc || doc.workspace_id !== ws.id) return null;
    const c: Customer | null = doc.customer_id ? await getCustomer(db, doc.customer_id) : null;
    return { doc, customer: parseSnapshot<CustomerSnapshot>(doc.customer_snapshot) ?? (c ? customerSnapshot(c) : null) };
  }, ['documents', 'document_items', 'payment_records', 'customers', 'workspaces', 'signatures'], [db, id, ws.id]);

  useEffect(() => {
    if (!q.data) return;
    const data = q.data;
    pdfExtras(db, data.doc, settings)
      .then((extras) => previewHtml({ doc: data.doc, business: businessSnapshot(ws), customer: data.customer, locale: ws.locale, today, paper: settings.paper, ...extras }))
      .then(setHtml);
  }, [db, q.data, ws, today, settings]);

  const ctx = q.data ? { doc: q.data.doc, business: businessSnapshot(ws), customer: q.data.customer, locale: ws.locale, today, paper: settings.paper } : null;
  const [share, sharing] = useAction(async () => ctx && sharePdf({ ...ctx, ...(await pdfExtras(db, ctx.doc, settings)) }), `Couldn't share PDF`);
  const [sent] = useAction(async () => {
    if (!q.data) return;
    if (await confirm({ title: 'Mark as sent?', message: 'Records that you sent it yourself. Sharing alone doesn’t count as sent.', confirmLabel: 'Mark as sent' })) await markSent(db, ws.id, q.data.doc.id);
  });

  if (q.data === null) return <Screen><EmptyState icon="document-outline" title="Document not found" action="Back" onAction={() => router.back()} /></Screen>;
  const doc = q.data?.doc;
  const isDraft = doc?.status === 'draft';

  return (
    <Screen
      scroll={false}
      footer={doc ? (
        isDraft ? (
          <>
            <Button title="Customize look" size="lg" fullWidth onPress={() => router.push({ pathname: '/documents/customize', params: { id } })} />
            <Button title="Back to editor" variant="link" fullWidth onPress={() => router.back()} />
          </>
        ) : (
          <>
            <Button title="Share PDF" size="lg" fullWidth loading={sharing} onPress={share} />
            {doc.status === 'issued' ? <Button title="Mark as sent" variant="link" fullWidth onPress={sent} /> : null}
          </>
        )
      ) : null}
    >
      <PageHeader
        title="PDF preview"
        subtitle={doc ? `${isDraft ? 'Draft' : 'Issued'} ${typeLabel(doc.type).toLowerCase()}${doc.number ? ` · ${doc.number}` : ''} · ${settings.paper === 'Letter' ? 'US Letter' : 'A4'}` : null}
      />
      <View style={[styles.paper, { borderColor: colors.border }]}>
        {html ? (
          <WebView
            originWhitelist={['about:blank', 'data:*']}
            source={{ html }}
            style={styles.web}
            javaScriptEnabled={false}
            setSupportMultipleWindows={false}
            accessibilityLabel={`Preview of ${doc ? typeLabel(doc.type) : 'document'}`}
          />
        ) : (
          <ActivityIndicator style={{ marginTop: space.xxxl }} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  paper: { flex: 1, borderWidth: 1, borderRadius: radius.md, overflow: 'hidden', backgroundColor: '#FFFFFF', marginBottom: space.sm },
  web: { flex: 1, backgroundColor: '#FFFFFF' },
});
