import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/button';
import { HeaderAction, PageHeader } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { addNote, deleteNote, updateNote } from '@/features/customers/repo';
import { useAction } from '@/hooks/use-action';
import { confirm } from '@/lib/confirm';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';

export default function NoteEditor() {
  const { customerId, noteId } = useLocalSearchParams<{ customerId: string; noteId?: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const [body, setBody] = useState('');

  useEffect(() => {
    if (!noteId) return;
    db.get<{ body: string }>('SELECT body FROM customer_notes WHERE id = ?', [noteId]).then((n) => n && setBody(n.body));
  }, [db, noteId]);

  const [save, saving] = useAction(async () => {
    if (noteId) await updateNote(db, ws.id, noteId, body);
    else await addNote(db, ws.id, customerId, body);
    router.back();
  });
  const [remove] = useAction(async () => {
    if (!noteId) return;
    if (!(await confirm({ title: 'Delete this note?', confirmLabel: 'Delete', destructive: true }))) return;
    await deleteNote(db, ws.id, noteId);
    router.back();
  });

  return (
    <Screen footer={
      <>
        <Button title={noteId ? 'Save note' : 'Add note'} size="lg" fullWidth loading={saving} disabled={!body.trim()} onPress={save} />
        {noteId ? <Button title="Delete note" variant="ghost" fullWidth onPress={remove} /> : null}
      </>
    }>
      <Stack.Screen options={{ headerLeft: () => <HeaderAction label="Cancel" onPress={() => router.back()} /> }} />
      <PageHeader title={noteId ? 'Edit note' : 'New note'} />
      <TextField label="Note" value={body} onChangeText={setBody} multiline autoFocus placeholder="Preferences, context, what you agreed…" style={{ minHeight: 180 }} />
      <Text variant="caption" color="textMuted">Notes are searchable and stay on this device.</Text>
    </Screen>
  );
}
