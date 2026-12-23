import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Button } from '@/components/button';
import { InfoNote, PageHeader } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { SignatureArt, SignaturePad } from '@/components/signature-pad';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { getDocument, signByClient, typeLabel } from '@/features/documents/repo';
import { parseStrokes, serializeStrokes, type SignatureStrokes } from '@/features/signatures/art';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { formatLocalDate } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

/** Hand the phone to your client: they type their name and sign. Printed on the PDF. */
export default function ClientSign() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const q = useLiveQuery(() => getDocument(db, id), ['documents'], [db, id]);
  const doc = q.data;
  const [name, setName] = useState('');
  const [strokes, setStrokes] = useState<SignatureStrokes | null>(null);
  const [save, saving] = useAction(async () => {
    if (!strokes) return;
    await signByClient(db, ws.id, id, { strokes: serializeStrokes(strokes), name: name || doc?.customer_name || null });
    haptic('success');
    router.back();
  }, `Couldn't save the signature`);
  const [clear] = useAction(async () => {
    await signByClient(db, ws.id, id, null);
  });
  const existing = parseStrokes(doc?.client_signature);

  if (doc && existing) {
    return (
      <Screen footer={<Button title="Done" size="lg" fullWidth onPress={() => router.back()} />}>
        <PageHeader title="Client signature" subtitle={`${doc.client_signed_name ?? 'Client'}${doc.client_signed_at ? ` · ${formatLocalDate(doc.client_signed_at.slice(0, 10), ws.locale)}` : ''}`} />
        <View style={{ alignItems: 'center', paddingVertical: space.lg }}><SignatureArt strokes={existing} height={90} /></View>
        <Button
          title="Remove client signature"
          variant="link"
          fullWidth
          onPress={() => Alert.alert('Remove the client’s signature?', 'It will no longer print on the PDF.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: clear }])}
        />
      </Screen>
    );
  }

  return (
    <Screen footer={<Button title="Save client signature" size="lg" fullWidth disabled={!strokes} loading={saving} onPress={save} />}>
      <PageHeader title="Client signs" subtitle={doc ? `${typeLabel(doc.type)} ${doc.number ?? '(draft)'} · hand your phone to your client` : undefined} />
      <TextField label="Client name" value={name} onChangeText={setName} placeholder={doc?.customer_name ?? 'Full name'} autoCapitalize="words" />
      <SignaturePad onChange={setStrokes} height={220} hint="Client signs here" />
      <InfoNote>The signature, name and date print on the PDF. This records that they signed on your phone; it isn’t a certified e-signature.</InfoNote>
      <Text variant="caption" color="textMuted">Stored only on this phone.</Text>
    </Screen>
  );
}
