import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { PageHeader } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { SignaturePad } from '@/components/signature-pad';
import { Text } from '@/components/text';
import { updateDocumentLook } from '@/features/documents/repo';
import type { SignatureStrokes } from '@/features/signatures/art';
import { createSignature } from '@/features/signatures/repo';
import { useAction } from '@/hooks/use-action';
import { haptic } from '@/lib/haptics';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';

/** Draw a signature with your finger. Turn the phone sideways for more room. */
export default function DrawSignature() {
  const { documentId } = useLocalSearchParams<{ documentId?: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const [strokes, setStrokes] = useState<SignatureStrokes | null>(null);
  const [save, saving] = useAction(async () => {
    if (!strokes) return;
    const id = await createSignature(db, ws.id, { strokes });
    if (documentId) await updateDocumentLook(db, ws.id, documentId, { signature_id: id });
    haptic('success');
    router.back();
  }, `Couldn't save the signature`);
  return (
    <Screen scroll={false} footer={<Button title="Save signature" size="lg" fullWidth disabled={!strokes} loading={saving} onPress={save} />}>
      <PageHeader title="Draw your signature" subtitle="Sign inside the box with your finger." />
      <SignaturePad onChange={setStrokes} height={260} />
      <Text variant="caption" color="textMuted">Saved on this phone and printed on your PDFs. You can delete it any time.</Text>
    </Screen>
  );
}
