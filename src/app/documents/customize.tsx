import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/button';
import { HtmlView } from '@/components/html-view';
import { Icon, type IconName } from '@/components/icon';
import { LedgerRow, ListGroup } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { EmptyState } from '@/components/states';
import { Text } from '@/components/text';
import { useProFeature } from '@/features/billing/use-pro-feature';
import { getCustomer } from '@/features/customers/repo';
import { pdfExtras, previewHtml } from '@/features/documents/pdf';
import { LANGUAGE_NAMES } from '@/features/documents/pdf-labels';
import { businessSnapshot, customerSnapshot, DOCUMENT_LANGUAGES, getDocument, parseSnapshot, updateDocumentLook, type CustomerSnapshot, type DocumentLanguage } from '@/features/documents/repo';
import { lookAccess } from '@/features/documents/template-picks';
import { accentHex, resolveLook, TEMPLATE_CATEGORIES, templatesIn } from '@/features/documents/templates';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { haptic } from '@/lib/haptics';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { DOCUMENT_ACCENTS, DOCUMENT_INK } from '@/theme/document-colors';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

type Tool = 'templates' | 'color' | 'size' | 'options';
const TOOLS: { id: Tool; label: string; icon: IconName }[] = [
  { id: 'templates', label: 'Templates', icon: 'grid-outline' },
  { id: 'color', label: 'Colour', icon: 'color-palette-outline' },
  { id: 'size', label: 'Font size', icon: 'text-outline' },
  { id: 'options', label: 'Options', icon: 'options-outline' },
];

/** Live-preview customiser for one draft (InvoiceBase "Customize"). Issued documents keep their look. */
export default function Customize() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const today = useToday();
  const { colors } = useTheme();
  const pro = useProFeature('templates');
  const langPro = useProFeature('languages');
  const [tool, setTool] = useState<Tool>('templates');
  const [html, setHtml] = useState<string | null>(null);

  const q = useLiveQuery(async () => {
    const doc = await getDocument(db, id);
    if (!doc || doc.workspace_id !== ws.id) return null;
    const c = doc.customer_id ? await getCustomer(db, doc.customer_id) : null;
    return { doc, customer: parseSnapshot<CustomerSnapshot>(doc.customer_snapshot) ?? (c ? customerSnapshot(c) : null) };
  }, ['documents', 'document_items', 'payment_records', 'customers', 'workspaces', 'signatures', 'document_attachments'], [db, id, ws.id]);

  useEffect(() => {
    if (!q.data) return;
    const data = q.data;
    let live = true;
    pdfExtras(db, data.doc, settings)
      .then((extras) => previewHtml({ doc: data.doc, business: businessSnapshot(ws), customer: data.customer, locale: ws.locale, today, paper: settings.paper, ...extras }))
      .then((h) => live && setHtml(h));
    return () => { live = false; };
  }, [db, q.data, ws, today, settings]);

  const [apply] = useAction(async (patch: Parameters<typeof updateDocumentLook>[3]) => {
    haptic('selection');
    await updateDocumentLook(db, ws.id, id, patch);
  });

  if (q.data === null) return <Screen><EmptyState icon="document-outline" title="Document not found" action="Back" onAction={() => router.back()} /></Screen>;
  const doc = q.data?.doc;
  const draft = doc?.status === 'draft';
  const look = doc ? resolveLook(doc, { templateId: settings.documentTemplate, accent: settings.documentAccent }) : null;

  const pickTemplate = (tid: string) => {
    const { locked } = lookAccess(tid, null, pro.allowed);
    if (locked) return pro.upgrade();
    apply({ template_id: tid, accent_color: null });
  };
  const pickColor = (hex: string | null) => {
    if (!look) return;
    if (hex && !pro.allowed && hex.toUpperCase() !== accentHex(look.template.accent).toUpperCase()) return pro.upgrade();
    apply({ template_id: look.template.id, accent_color: hex });
  };

  return (
    <Screen scroll={false} footer={<Button title="Done" size="lg" fullWidth onPress={() => router.back()} />}>
      <View style={[styles.paper, { borderColor: colors.border }]}>
        {html ? <HtmlView html={html} accessibilityLabel="Live preview of the document" /> : null}
      </View>
      {!draft && doc ? <Text variant="caption" color="textMuted">This document is issued, so its template, colour and text are fixed. You can still hide or show the PAID stamp.</Text> : null}

      <View style={[styles.tray, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {tool === 'templates' && draft && look ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.sm }}>
            {TEMPLATE_CATEGORIES.flatMap((c) => templatesIn(c.id)).map((t) => {
              const locked = lookAccess(t.id, null, pro.allowed).locked;
              const on = look.template.id === t.id;
              return (
                <Pressable key={t.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${t.name}${locked ? ', Pro' : ''}`} onPress={() => pickTemplate(t.id)} style={({ pressed }) => [styles.chip, { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primarySoft : colors.background, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
                  <View style={[styles.dot, { backgroundColor: accentHex(t.accent) }]} />
                  <Text variant="subheading" color={on ? 'primary' : 'text'}>{t.name}</Text>
                  {locked ? <Icon name="lock-closed" size={12} color="textMuted" /> : null}
                </Pressable>
              );
            })}
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/templates', params: { documentId: id } })} style={[styles.chip, { borderColor: colors.border }]}>
              <Text variant="subheading" color="primary">See all</Text>
            </Pressable>
          </ScrollView>
        ) : null}

        {tool === 'color' && draft && look ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingHorizontal: space.sm, alignItems: 'center' }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Template colour" accessibilityState={{ selected: !doc?.accent_color }} onPress={() => pickColor(null)} style={[styles.swatch, { backgroundColor: accentHex(look.template.accent), borderColor: !doc?.accent_color ? colors.text : 'transparent' }]}>
              <Icon name="refresh" size={16} color="onPrimary" />
            </Pressable>
            {DOCUMENT_ACCENTS.map((a) => {
              const on = doc?.accent_color?.toUpperCase() === a.hex.toUpperCase();
              return (
                <Pressable key={a.id} accessibilityRole="button" accessibilityLabel={`${a.name}${pro.allowed ? '' : ', Pro'}`} accessibilityState={{ selected: on }} onPress={() => pickColor(a.hex)} style={[styles.swatch, { backgroundColor: a.hex, borderColor: on ? colors.text : 'transparent' }]}>
                  {!pro.allowed ? <Icon name="lock-closed" size={12} color="onPrimary" /> : on ? <Icon name="checkmark" size={16} color="onPrimary" /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {tool === 'size' && draft && doc ? (
          <View style={{ paddingHorizontal: space.sm }}>
            <Segmented value={doc.font_size} onChange={(v) => apply({ font_size: v })} options={[{ value: 's', label: 'Small' }, { value: 'm', label: 'Normal' }, { value: 'l', label: 'Large' }]} />
          </View>
        ) : null}

        {(tool === 'options' || !draft) && doc ? (
          <ScrollView style={{ maxHeight: 260 }} contentContainerStyle={{ paddingHorizontal: space.sm, gap: space.sm }}>
            {draft ? (
              <View style={{ gap: space.sm }}>
                <Text variant="subheading">Price table</Text>
                <Segmented value={doc.table_style} onChange={(v) => apply({ table_style: v })} options={[{ value: 'full', label: 'Qty · rate · amount' }, { value: 'simple', label: 'Description · amount' }]} />
                <Text variant="caption" color="textMuted">{doc.table_style === 'simple' ? 'Each line shows its working under the description, e.g. "318 ft × Rs 904".' : 'Quantity, unit price and amount in their own columns.'}</Text>
                <View style={styles.row}>
                  <Text variant="body" style={{ flex: 1 }}>Subtotal after each section</Text>
                  <Switch value={doc.section_subtotals === 1} onValueChange={(v) => apply({ section_subtotals: v ? 1 : 0 })} trackColor={{ true: colors.primary, false: colors.borderStrong }} accessibilityLabel="Subtotal after each section" />
                </View>
                <View style={styles.row}>
                  <Text variant="body" style={{ flex: 1 }}>“Prepared by” and “Client acceptance” lines</Text>
                  <Switch value={doc.sign_lines === 1} onValueChange={(v) => apply({ sign_lines: v ? 1 : 0 })} trackColor={{ true: colors.primary, false: colors.borderStrong }} accessibilityLabel="Signature lines" />
                </View>
              </View>
            ) : null}
            {doc.type === 'invoice' ? (
              <View style={styles.row}>
                <Text variant="body" style={{ flex: 1 }}>Show PAID stamp when fully paid</Text>
                <Switch value={doc.show_paid_stamp === 1} onValueChange={(v) => apply({ show_paid_stamp: v ? 1 : 0 })} trackColor={{ true: colors.primary, false: colors.borderStrong }} accessibilityLabel="Show PAID stamp" />
              </View>
            ) : null}
            {draft ? (
              <ListGroup>
                <LedgerRow icon="create-outline" title="Signature" meta={doc.signature_id ? 'Signed' : 'Not signed'} onPress={() => router.push({ pathname: '/signatures', params: { documentId: id } })} />
                <LedgerRow icon="image-outline" title="Logo" meta={ws.logo_uri ? 'Shown on the document' : 'Add your logo'} onPress={() => router.push('/settings/business')} />
                <LedgerRow icon="list-outline" title="Specifications" meta="Brand, thickness, colour… before the prices" onPress={() => router.push({ pathname: '/documents/specs', params: { id } })} />
                <LedgerRow
                  icon="language-outline"
                  title="Language"
                  meta={`${LANGUAGE_NAMES[doc.language ?? 'en']}${langPro.allowed ? '' : ' · more languages with Pro'}`}
                  onPress={() => {
                    if (!langPro.allowed) return langPro.upgrade();
                    const i = DOCUMENT_LANGUAGES.indexOf(doc.language ?? 'en');
                    const next: DocumentLanguage = DOCUMENT_LANGUAGES[(i + 1) % DOCUMENT_LANGUAGES.length]!;
                    apply({ language: next === 'en' ? null : next });
                  }}
                  divider={false}
                />
              </ListGroup>
            ) : null}
          </ScrollView>
        ) : null}

        {draft ? (
          <View style={styles.tools} accessibilityRole="tablist">
            {TOOLS.map((t) => {
              const on = tool === t.id;
              return (
                <Pressable key={t.id} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label} onPress={() => { haptic('selection'); setTool(t.id); }} style={styles.tool}>
                  <Icon name={t.icon} size={22} color={on ? 'primary' : 'textMuted'} />
                  <Text variant="caption" color={on ? 'primary' : 'textMuted'}>{t.label}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  paper: { flex: 1, borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: DOCUMENT_INK.paper },
  tray: { borderWidth: 1, borderRadius: radius.lg, paddingVertical: space.md, gap: space.md },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 40 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  swatch: { width: 40, height: 40, borderRadius: 20, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  tools: { flexDirection: 'row', justifyContent: 'space-around' },
  tool: { alignItems: 'center', gap: 2, minWidth: 64, minHeight: 44, justifyContent: 'center' },
});
