import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/button';
import { HeaderAction, PageHeader } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { deleteSavedText, getSavedText, saveSavedText, type SavedTextKind } from '@/features/saved-texts/repo';
import { useAction } from '@/hooks/use-action';
import { confirm } from '@/lib/confirm';
import { isAppError } from '@/lib/errors';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';

export default function SavedTextEdit() {
  const { kind = 'terms', id } = useLocalSearchParams<{ kind?: SavedTextKind; id?: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (id) getSavedText(db, ws.id, id).then((t) => { if (t) { setTitle(t.title); setBody(t.body); } });
  }, [db, ws.id, id]);

  const [save, saving] = useAction(async () => {
    try {
      await saveSavedText(db, ws.id, { kind, title, body }, id);
      router.back();
    } catch (e) {
      if (isAppError(e) && e.code === 'validation') return setError(e.message);
      throw e;
    }
  });
  const [remove] = useAction(async () => {
    if (!id || !(await confirm({ title: 'Delete this text?', message: 'Documents that already use it keep their copy.', confirmLabel: 'Delete', destructive: true }))) return;
    await deleteSavedText(db, ws.id, id);
    router.back();
  });
  const payment = kind === 'payment';
  return (
    <Screen footer={<><Button title="Save" size="lg" fullWidth loading={saving} onPress={save} />{id ? <Button title="Delete" variant="link" fullWidth onPress={remove} /> : null}</>}>
      <Stack.Screen options={{ headerLeft: () => <HeaderAction label="Cancel" onPress={() => router.back()} /> }} />
      <PageHeader title={id ? 'Edit' : payment ? 'New payment method' : 'New terms'} />
      <TextField label="Name" value={title} onChangeText={(v) => { setTitle(v); setError(null); }} placeholder={payment ? 'e.g. Bank transfer' : 'e.g. Standard terms'} autoFocus={!id} error={error && !title.trim() ? error : undefined} />
      <TextField
        label={payment ? 'Payment details' : 'Text'}
        value={body}
        onChangeText={(v) => { setBody(v); setError(null); }}
        multiline
        placeholder={payment ? 'Account name, bank, account number or IBAN, reference to use…' : 'e.g. Payment within 14 days. 50% deposit to start.'}
        error={error && title.trim() ? error : undefined}
        hint={payment ? 'Printed as written. Opero never checks or stores card details.' : undefined}
      />
    </Screen>
  );
}
