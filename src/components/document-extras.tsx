import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { useProFeature } from '@/features/billing/use-pro-feature';
import { parseCustomFields } from '@/features/documents/pdf-html';
import { addAttachment, listAttachments, MAX_ATTACHMENTS, removeAttachment, updateDocumentLook, type DocumentDetail } from '@/features/documents/repo';
import { choosePhotoSource } from '@/features/media/photo-source';
import { pickImageToStore } from '@/features/media/store-image';
import { getTemplate, resolveLook } from '@/features/documents/templates';
import { getSignature } from '@/features/signatures/repo';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { haptic } from '@/lib/haptics';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

import { Icon } from './icon';
import { LedgerRow, SectionTitle } from './ledger';
import { Text } from './text';
import { TextField } from './text-field';

/**
 * Look, signatures and extra fields for a document. Drafts can change everything; issued
 * documents only the PAID stamp, the private note and the client's signature.
 */
export function DocumentExtras({ doc }: { doc: DocumentDetail }) {
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const { colors } = useTheme();
  const draft = doc.status === 'draft';
  const clientPro = useProFeature('client_signature');
  const fieldsPro = useProFeature('custom_fields');
  const photosPro = useProFeature('attachments');
  const photos = useLiveQuery(() => listAttachments(db, doc.id), ['document_attachments'], [db, doc.id]);
  const [addPhoto, adding] = useAction(async () => {
    if (!photosPro.allowed) return photosPro.upgrade();
    const source = await choosePhotoSource();
    if (!source) return;
    const uri = await pickImageToStore({ folder: 'attachments', prefix: doc.id, source });
    if (uri) await addAttachment(db, ws.id, doc.id, uri);
  }, `Couldn't add the photo`);
  const [dropPhoto] = useAction((id: string) => removeAttachment(db, ws.id, id));
  const sig = useLiveQuery(() => getSignature(db, ws.id, doc.signature_id), ['signatures'], [db, ws.id, doc.signature_id]);
  const { template, accent } = resolveLook(doc, { templateId: settings.documentTemplate, accent: settings.documentAccent });
  const [patch] = useAction((p: Parameters<typeof updateDocumentLook>[3]) => updateDocumentLook(db, ws.id, doc.id, p));

  const [head, setHead] = useState(doc.head_note ?? '');
  const [foot, setFoot] = useState(doc.foot_note ?? '');
  const [priv, setPriv] = useState(doc.private_note ?? '');
  const [fields, setFields] = useState(() => parseCustomFields(doc.custom_fields));
  const [fieldError, setFieldError] = useState<string | null>(null);
  const saveFields = (next: { label: string; value: string }[]) => {
    const clean = next.filter((f) => f.label.trim() && f.value.trim());
    if (next.some((f) => !!f.label.trim() !== !!f.value.trim())) return setFieldError('Fill in both the name and the value');
    setFieldError(null);
    patch({ custom_fields: clean });
  };

  const signed = !!doc.client_signature;
  const paidStamp = doc.type === 'invoice' && doc.status !== 'void';

  return (
    <View style={{ gap: space.sm }}>
      <SectionTitle title="Look & signature" action={draft ? 'Customize' : undefined} onAction={() => router.push({ pathname: '/documents/customize', params: { id: doc.id } })} actionLabel="Customize with live preview" />
      <View>
        <LedgerRow
          icon="color-palette-outline"
          title="Template"
          meta={`${template.name} · ${getTemplate(template.id).category[0]!.toUpperCase()}${template.category.slice(1)}`}
          value={undefined}
          onPress={draft ? () => router.push({ pathname: '/templates', params: { documentId: doc.id } }) : undefined}
          accessibilityLabel={`Template ${template.name}${draft ? ', change' : ''}`}
        />
        <View pointerEvents="none" style={[styles.swatch, { backgroundColor: accent, borderColor: colors.border }]} />
      </View>
      <LedgerRow
        icon="create-outline"
        title="Your signature"
        meta={sig.data ? (sig.data.kind === 'image' ? 'Photo signature' : 'Drawn signature') : 'Not signed'}
        onPress={draft ? () => router.push({ pathname: '/signatures', params: { documentId: doc.id } }) : undefined}
      />
      {doc.status !== 'void' ? (
        <LedgerRow
          icon="finger-print-outline"
          title="Client signature"
          meta={signed ? `Signed${doc.client_signed_name ? ` by ${doc.client_signed_name}` : ''}` : clientPro.allowed ? 'Let your client sign on this phone' : 'Pro'}
          onPress={() => (signed || clientPro.allowed ? router.push({ pathname: '/documents/sign', params: { id: doc.id } }) : clientPro.upgrade())}
        />
      ) : null}
      {paidStamp ? (
        <View style={[styles.switchRow, { borderBottomColor: colors.border }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="bodyStrong">Show PAID stamp</Text>
            <Text variant="callout" color="textMuted">Printed once your recorded payments cover the total.</Text>
          </View>
          <Switch
            value={doc.show_paid_stamp === 1}
            onValueChange={(v) => { haptic('selection'); patch({ show_paid_stamp: v ? 1 : 0 }); }}
            trackColor={{ true: colors.primary, false: colors.borderStrong }}
            accessibilityLabel="Show PAID stamp"
          />
        </View>
      ) : null}

      {draft ? (
        <>
          <TextField label="Note above the items" optional value={head} onChangeText={setHead} onBlur={() => head !== (doc.head_note ?? '') && patch({ head_note: head })} multiline placeholder="e.g. Thanks for choosing us — here’s the work we agreed" />
          <TextField label="Note at the end" optional value={foot} onChangeText={setFoot} onBlur={() => foot !== (doc.foot_note ?? '') && patch({ foot_note: foot })} multiline placeholder="e.g. Warranty or delivery details" />
          <View style={{ gap: space.xs }}>
            <Text variant="subheading">Custom fields</Text>
            {!fieldsPro.allowed && !fields.length ? (
              <LedgerRow icon="lock-closed-outline" title="Add custom fields" meta="PO number, vehicle, project code… Pro" onPress={fieldsPro.upgrade} />
            ) : (
              <>
                {fields.map((f, i) => (
                  <View key={i} style={styles.fieldRow}>
                    <View style={{ flex: 2 }}>
                      <TextField label="Name" value={f.label} onChangeText={(t) => setFields((a) => a.map((x, k) => (k === i ? { ...x, label: t } : x)))} onBlur={() => saveFields(fields)} placeholder="PO number" />
                    </View>
                    <View style={{ flex: 3 }}>
                      <TextField label="Value" value={f.value} onChangeText={(t) => setFields((a) => a.map((x, k) => (k === i ? { ...x, value: t } : x)))} onBlur={() => saveFields(fields)} placeholder="4471" />
                    </View>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${f.label || 'field'}`} hitSlop={10} style={styles.remove} onPress={() => { const next = fields.filter((_, k) => k !== i); setFields(next); saveFields(next); }}>
                      <Icon name="close-circle" size={22} color="textMuted" />
                    </Pressable>
                  </View>
                ))}
                {fieldError ? <Text variant="caption" color="danger">{fieldError}</Text> : null}
                {fields.length < 10 ? (
                  <Pressable accessibilityRole="button" onPress={() => setFields((a) => [...a, { label: '', value: '' }])} style={[styles.add, { borderColor: colors.border }]}>
                    <Icon name="add" size={18} color="primary" />
                    <Text variant="subheading" color="primary">Add a field</Text>
                  </Pressable>
                ) : null}
              </>
            )}
          </View>
        </>
      ) : null}
      {draft || photos.data?.length ? (
        <View style={{ gap: space.xs }}>
          <Text variant="subheading">Photos</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: space.sm }}>
            {(photos.data ?? []).map((p) => (
              <View key={p.id}>
                <Image source={{ uri: p.uri }} style={[styles.thumb, { borderColor: colors.border }]} accessibilityLabel="Attached photo" />
                {draft ? (
                  <Pressable accessibilityRole="button" accessibilityLabel="Remove photo" hitSlop={8} onPress={() => dropPhoto(p.id)} style={[styles.thumbX, { backgroundColor: colors.surface }]}>
                    <Icon name="close" size={14} color="text" />
                  </Pressable>
                ) : null}
              </View>
            ))}
            {draft && (photos.data?.length ?? 0) < MAX_ATTACHMENTS ? (
              <Pressable accessibilityRole="button" accessibilityLabel={photosPro.allowed ? 'Add a photo' : 'Add a photo, Pro'} onPress={addPhoto} disabled={adding} style={[styles.thumb, styles.addThumb, { borderColor: colors.border }]}>
                <Icon name={photosPro.allowed ? 'camera-outline' : 'lock-closed-outline'} size={22} color="primary" />
                <Text variant="caption" color="primary">{photosPro.allowed ? 'Add photo' : 'Pro'}</Text>
              </Pressable>
            ) : null}
          </ScrollView>
          {draft ? <Text variant="caption" color="textMuted">Printed after the totals: photos of the work, plans or receipts.</Text> : null}
        </View>
      ) : null}
      <TextField label="Private note" optional value={priv} onChangeText={setPriv} onBlur={() => priv !== (doc.private_note ?? '') && patch({ private_note: priv })} multiline placeholder="Only you see this — never printed or sent" />
    </View>
  );
}

const styles = StyleSheet.create({
  swatch: { position: 'absolute', right: 32, top: '50%', marginTop: -11, width: 22, height: 22, borderRadius: 11, borderWidth: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  fieldRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  remove: { paddingBottom: 14 },
  thumb: { width: 76, height: 76, borderRadius: radius.md, borderWidth: 1 },
  addThumb: { alignItems: 'center', justifyContent: 'center', gap: 2, borderStyle: 'dashed' },
  thumbX: { position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs, borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.md, minHeight: 44 },
});
