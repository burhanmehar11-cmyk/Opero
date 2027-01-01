import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { HeaderAction, PageHeader, SectionTitle } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { EmptyState } from '@/components/states';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { getDocument, updateDocumentLook } from '@/features/documents/repo';
import { parseSpecs, SPEC_LIMITS, SPEC_PRESETS, type SpecSection } from '@/features/documents/specs';
import { useAction } from '@/hooks/use-action';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

/** Specification sections for one draft: "Aluminium → Gauge: 1.6 mm", printed before the prices. */
export default function SpecsEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const { colors } = useTheme();
  const [sections, setSections] = useState<SpecSection[] | null>(null);
  const [status, setStatus] = useState<'loading' | 'draft' | 'issued' | 'missing'>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getDocument(db, id).then((d) => {
      if (!d || d.workspace_id !== ws.id) return setStatus('missing');
      setStatus(d.status === 'draft' ? 'draft' : 'issued');
      setSections(parseSpecs(d.specs));
    });
  }, [db, id, ws.id]);

  const edit = (k: number, next: Partial<SpecSection>) => setSections((all) => all!.map((s, i) => (i === k ? { ...s, ...next } : s)));
  const editRow = (k: number, r: number, next: { label?: string; value?: string }) =>
    setSections((all) => all!.map((s, i) => (i === k ? { ...s, rows: s.rows.map((row, j) => (j === r ? { ...row, ...next } : row)) } : s)));
  const addSection = (title = '', labels: string[] = ['']) =>
    setSections((all) => [...all!, { title, rows: labels.map((label) => ({ label, value: '' })) }]);

  const [save, saving] = useAction(async () => {
    if (!sections) return;
    setError(null);
    try {
      await updateDocumentLook(db, ws.id, id, { specs: sections });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : `Couldn't save the specifications`);
    }
  });

  if (status === 'missing') return <Screen><EmptyState icon="document-outline" title="Document not found" action="Back" onAction={() => router.back()} /></Screen>;
  if (status === 'issued') {
    return (
      <Screen>
        <PageHeader title="Specifications" subtitle="This document is issued, so its specifications are fixed. Duplicate it to change them." />
        {sections?.map((s, k) => (
          <Card key={k} style={{ gap: space.xs }}>
            <Text variant="subheading">{s.title || 'Untitled section'}</Text>
            {s.rows.map((r, j) => <Text key={j} variant="callout">{r.label ? `${r.label}: ` : ''}{r.value}</Text>)}
          </Card>
        ))}
      </Screen>
    );
  }

  return (
    <Screen footer={<Button title="Save specifications" size="lg" fullWidth loading={saving} disabled={!sections} onPress={save} />}>
      <Stack.Screen options={{ headerLeft: () => <HeaderAction label="Cancel" onPress={() => router.back()} /> }} />
      <PageHeader title="Specifications" subtitle="What you will supply — brand, thickness, colour, measurement. Printed as tables before the prices. Rows without a value are left out." />
      {error ? <Text variant="callout" color="danger" accessibilityRole="alert">{error}</Text> : null}

      {sections?.map((s, k) => (
        <Card key={k} style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <TextField label={`Section ${k + 1}`} value={s.title} onChangeText={(title) => edit(k, { title })} placeholder="e.g. Aluminium" maxLength={SPEC_LIMITS.title} />
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove section ${s.title || k + 1}`} hitSlop={8} onPress={() => setSections((all) => all!.filter((_, i) => i !== k))} style={styles.iconBtn}>
              <Icon name="trash-outline" size={20} color="danger" />
            </Pressable>
          </View>
          {s.rows.map((r, j) => (
            <View key={j} style={[styles.row, { borderTopColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <TextField label="Name" value={r.label} onChangeText={(label) => editRow(k, j, { label })} placeholder="e.g. Gauge" maxLength={SPEC_LIMITS.label} />
              </View>
              <View style={{ flex: 1.4 }}>
                <TextField label="Value" value={r.value} onChangeText={(value) => editRow(k, j, { value })} placeholder="e.g. 1.6 mm" maxLength={SPEC_LIMITS.value} multiline />
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove row ${r.label || j + 1}`} hitSlop={8} onPress={() => edit(k, { rows: s.rows.filter((_, i) => i !== j) })} style={styles.iconBtn}>
                <Icon name="close" size={18} color="textMuted" />
              </Pressable>
            </View>
          ))}
          {s.rows.length < SPEC_LIMITS.rows ? (
            <Button title="+ Add row" variant="link" onPress={() => edit(k, { rows: [...s.rows, { label: '', value: '' }] })} />
          ) : null}
        </Card>
      ))}

      {sections && sections.length < SPEC_LIMITS.sections ? (
        <View style={{ gap: space.sm }}>
          <SectionTitle title="Add a section" />
          <View style={styles.chips}>
            {SPEC_PRESETS.map((p) => (
              <Pressable key={p.title} accessibilityRole="button" accessibilityLabel={`Add ${p.title} section`} onPress={() => addSection(p.title, p.labels)}
                style={({ pressed }) => [styles.chip, { borderColor: colors.border, backgroundColor: colors.surface, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
                <Text variant="callout">+ {p.title}</Text>
              </Pressable>
            ))}
            <Pressable accessibilityRole="button" accessibilityLabel="Add an empty section" onPress={() => addSection()}
              style={({ pressed }) => [styles.chip, { borderColor: colors.primary, backgroundColor: colors.primarySoft, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
              <Text variant="callout" color="primary">+ Empty section</Text>
            </Pressable>
          </View>
          <Text variant="caption" color="textMuted">Presets only fill in the names; you type the values.</Text>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm },
  iconBtn: { minWidth: 40, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 40, justifyContent: 'center' },
});
