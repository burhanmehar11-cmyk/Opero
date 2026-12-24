
import { router, useLocalSearchParams } from 'expo-router';
import { Alert, Image, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { InfoNote, ListGroup, PageHeader } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { SignatureArt } from '@/components/signature-pad';
import { Text } from '@/components/text';
import { useProFeature } from '@/features/billing/use-pro-feature';
import { getDocument, updateDocumentLook } from '@/features/documents/repo';
import { choosePhotoSource } from '@/features/media/photo-source';
import { pickImageToStore } from '@/features/media/store-image';
import { parseStrokes } from '@/features/signatures/art';
import { createSignature, deleteSignature, listSignatures, setDefaultSignature, type SignatureRow } from '@/features/signatures/repo';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { haptic } from '@/lib/haptics';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { DOCUMENT_INK } from '@/theme/document-colors';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

/**
 * Saved signatures. From a draft (documentId) a tap signs that draft; otherwise a tap makes
 * it the default for new documents.
 */
export default function Signatures() {
  const { documentId } = useLocalSearchParams<{ documentId?: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const photoPro = useProFeature('signature_photo');
  const list = useLiveQuery(() => listSignatures(db, ws.id), ['signatures'], [db, ws.id]);
  const doc = useLiveQuery(async () => (documentId ? getDocument(db, documentId) : null), ['documents'], [db, documentId]);
  const sigs = list.data ?? [];
  const many = sigs.length >= 1;

  const [choose] = useAction(async (s: SignatureRow) => {
    haptic('selection');
    if (documentId) {
      await updateDocumentLook(db, ws.id, documentId, { signature_id: s.id });
      router.back();
    } else {
      await setDefaultSignature(db, ws.id, s.id);
    }
  });
  const [none] = useAction(async () => {
    if (!documentId) return;
    await updateDocumentLook(db, ws.id, documentId, { signature_id: null });
    router.back();
  });
  const [fromPhoto, picking] = useAction(async () => {
    if (!photoPro.allowed) return photoPro.upgrade();
    const source = await choosePhotoSource('Signature from a photo');
    if (!source) return;
    const uri = await pickImageToStore({ folder: 'signatures', prefix: 'signature', edit: true, source });
    if (!uri) return;
    const id = await createSignature(db, ws.id, { imageUri: uri });
    if (documentId) await updateDocumentLook(db, ws.id, documentId, { signature_id: id });
    haptic('success');
  }, `Couldn't use that photo`);
  const draw = () => {
    if (many && !photoPro.allowed) return photoPro.upgrade();
    router.push({ pathname: '/signatures/draw', params: documentId ? { documentId } : {} });
  };
  const [remove] = useAction(async (s: SignatureRow) => {
    await deleteSignature(db, ws.id, s.id);
  });
  const confirmRemove = (s: SignatureRow) =>
    Alert.alert('Delete this signature?', 'Drafts using it will have no signature. Issued documents keep theirs.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove(s) },
    ]);

  return (
    <Screen
      footer={
        <>
          <Button title={many ? 'Draw another signature' : 'Draw your signature'} icon="create-outline" size="lg" fullWidth onPress={draw} />
          <Button title={photoPro.allowed ? 'Use a photo of your signature or stamp' : 'Use a photo (Pro)'} variant="link" fullWidth loading={picking} onPress={fromPhoto} />
        </>
      }
    >
      <PageHeader title="Signature" subtitle={documentId ? 'Choose the signature printed on this document.' : 'Printed at the bottom of your quotes and invoices. The default signs new documents.'} />
      {sigs.length ? (
        <ListGroup>
          {sigs.map((s) => (
            <Row
              key={s.id}
              s={s}
              selected={documentId ? doc.data?.signature_id === s.id : s.is_default === 1}
              tag={s.is_default ? 'Default' : null}
              onPress={() => choose(s)}
              onDelete={() => confirmRemove(s)}
            />
          ))}
        </ListGroup>
      ) : (
        <InfoNote icon="create-outline">No signature yet. Draw one with your finger — it prints sharp on every PDF.</InfoNote>
      )}
      {documentId && doc.data?.signature_id ? <Button title="No signature on this document" variant="link" fullWidth onPress={none} /> : null}
      {!photoPro.allowed ? <Text variant="caption" color="textMuted">Free includes one drawn signature. Pro adds photos of signatures or stamps and several saved signatures.</Text> : null}
    </Screen>
  );
}

function Row({ s, selected, tag, onPress, onDelete }: { s: SignatureRow; selected: boolean; tag: string | null; onPress: () => void; onDelete: () => void }) {
  const { colors } = useTheme();
  const strokes = parseStrokes(s.strokes);
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={`${s.kind === 'image' ? 'Photo signature' : 'Drawn signature'}${tag ? `, ${tag}` : ''}`} onPress={onPress} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
      <View style={[styles.art, { borderColor: selected ? colors.primary : colors.border }]}>
        {strokes ? <SignatureArt strokes={strokes} height={52} /> : s.image_uri ? <Image source={{ uri: s.image_uri }} style={{ width: 160, height: 52 }} resizeMode="contain" accessibilityIgnoresInvertColors /> : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{s.kind === 'image' ? 'Photo' : 'Drawn'}</Text>
        {tag ? <Text variant="caption" color="primary">{tag}</Text> : null}
      </View>
      {selected ? <Icon name="checkmark-circle" size={22} color="primary" /> : null}
      <Pressable accessibilityRole="button" accessibilityLabel="Delete signature" hitSlop={10} onPress={onDelete}>
        <Icon name="trash-outline" size={20} color="textMuted" />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, paddingHorizontal: space.md },
  art: { width: 172, height: 64, borderWidth: 1.5, borderRadius: radius.md, backgroundColor: DOCUMENT_INK.paper, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
