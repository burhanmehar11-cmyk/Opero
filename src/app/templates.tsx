import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { HtmlView } from '@/components/html-view';
import { Icon } from '@/components/icon';
import { PageHeader } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { FilterChips } from '@/components/segmented';
import { Text } from '@/components/text';
import { useProFeature } from '@/features/billing/use-pro-feature';
import { getDocument, updateDocumentLook } from '@/features/documents/repo';
import { templateGalleryHtml } from '@/features/documents/template-gallery';
import { ALL_TEMPLATES, lookAccess, RECOMMENDED } from '@/features/documents/template-picks';
import { accentHex, getTemplate, TEMPLATE_CATEGORIES, type TemplateCategory } from '@/features/documents/templates';
import { useTemplateCards } from '@/features/documents/use-template-cards';
import { setSetting } from '@/features/settings/repo';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { haptic } from '@/lib/haptics';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { DOCUMENT_ACCENTS } from '@/theme/document-colors';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

type Tab = 'recommended' | TemplateCategory;

/**
 * Template gallery. With a documentId it styles that draft; otherwise it sets the default
 * for new documents. Previews use an example invoice with your own business details.
 */
export default function Templates() {
  const { documentId, from } = useLocalSearchParams<{ documentId?: string; from?: 'onboarding' }>();
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const { colors } = useTheme();
  const pro = useProFeature('templates');

  const doc = useLiveQuery(async () => (documentId ? getDocument(db, documentId) : null), ['documents'], [db, documentId]);
  const start = documentId ? doc.data : undefined;
  const initialTemplate = (documentId ? start?.template_id : null) ?? settings.documentTemplate;
  const initialAccent = (documentId ? start?.accent_color : null) ?? (documentId && start?.template_id ? null : settings.documentAccent);

  const [tab, setTab] = useState<Tab>('recommended');
  const [picked, setPicked] = useState<string | null>(null);
  const [accent, setAccent] = useState<string | null | undefined>(undefined);
  const templateId = picked ?? initialTemplate;
  const chosenAccent = accent === undefined ? initialAccent : accent;

  const list = useMemo(() => (tab === 'recommended' ? RECOMMENDED : ALL_TEMPLATES.filter((t) => t.category === tab)), [tab]);
  const cards = useTemplateCards(list, chosenAccent);
  const html = useMemo(
    () => (cards ? templateGalleryHtml({ mode: 'grid', cards, selected: templateId, colors: { background: colors.background, text: colors.text } }) : null),
    [cards, templateId, colors.background, colors.text],
  );
  const onMessage = useCallback((m: string) => {
    if (m.startsWith('pick:')) {
      haptic('selection');
      setPicked(m.slice(5));
    }
  }, []);

  const { template, locked } = lookAccess(templateId, chosenAccent, pro.allowed);
  const [save, saving] = useAction(async () => {
    if (locked) return pro.upgrade();
    if (documentId) {
      await updateDocumentLook(db, ws.id, documentId, { template_id: templateId, accent_color: chosenAccent });
    } else {
      await setSetting(db, 'documentTemplate', templateId);
      await setSetting(db, 'documentAccent', chosenAccent);
    }
    haptic('success');
    if (from === 'onboarding') router.replace('/(tabs)');
    else router.back();
  });

  if (documentId && doc.data && doc.data.status !== 'draft') {
    return (
      <Screen>
        <PageHeader title="Template" subtitle="Issued documents keep the look they were issued with. Duplicate it to use another template." />
      </Screen>
    );
  }

  const tabs = [{ value: 'recommended' as Tab, label: 'Recommended' }, ...TEMPLATE_CATEGORIES.map((c) => ({ value: c.id as Tab, label: c.label }))];

  return (
    <Screen
      scroll={false}
      footer={
        <Button
          title={locked ? `Unlock ${template.name} with Pro` : documentId ? 'Use on this document' : 'Use for new documents'}
          icon={locked ? 'lock-closed' : undefined}
          size="lg"
          fullWidth
          loading={saving}
          onPress={save}
        />
      }
    >
      <PageHeader title="Templates" subtitle={documentId ? 'Choose a look for this document.' : 'The look for your new quotes and invoices.'} />
      <View>
        <FilterChips value={tab} options={tabs} onChange={(v) => { haptic('selection'); setTab(v); }} />
      </View>
      <ScrollView style={{ flexGrow: 0 }} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.swatches} accessibilityRole="radiogroup" accessibilityLabel="Colour">
        <Swatch label={`${getTemplate(templateId).name} colour`} hex={accentHex(getTemplate(templateId).accent)} selected={!chosenAccent} original onPress={() => setAccent(null)} />
        {DOCUMENT_ACCENTS.map((a) => (
          <Swatch key={a.id} label={a.name} hex={a.hex} selected={chosenAccent?.toUpperCase() === a.hex.toUpperCase()} locked={!pro.allowed} onPress={() => setAccent(a.hex)} />
        ))}
      </ScrollView>
      <View style={[styles.grid, { backgroundColor: colors.background }]}>
        {html ? <HtmlView html={html} scripts onMessage={onMessage} accessibilityLabel="Templates" /> : <ActivityIndicator style={{ marginTop: space.xxxl }} />}
      </View>
      {locked ? (
        <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
          {template.pro ? 'Pro template.' : 'Custom colours are part of Pro.'} Free includes one template from each style in its own colour.
        </Text>
      ) : null}
    </Screen>
  );
}

function Swatch({ label, hex, selected, onPress, locked, original }: { label: string; hex: string; selected: boolean; onPress: () => void; locked?: boolean; original?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${label}${locked ? ', Pro' : ''}`}
      onPress={() => { haptic('selection'); onPress(); }}
      hitSlop={4}
      style={[styles.swatchRing, { borderColor: selected ? colors.primary : 'transparent' }]}
    >
      <View style={[styles.swatch, { backgroundColor: hex }]}>
        {original ? <Icon name="sparkles" size={14} color="onPrimary" /> : selected ? <Icon name="checkmark" size={16} color="onPrimary" /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  swatches: { gap: space.xs, paddingVertical: space.xs },
  swatchRing: { borderWidth: 2, borderRadius: radius.pill, padding: 2 },
  swatch: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  grid: { flex: 1, marginHorizontal: -space.lg },
});
