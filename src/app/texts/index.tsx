import { router, Stack, useLocalSearchParams } from 'expo-router';

import { HeaderAction, InfoNote, LedgerRow, ListGroup, PageHeader } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { EmptyState } from '@/components/states';
import { updateDraft } from '@/features/documents/repo';
import { listSavedTexts, type SavedTextKind } from '@/features/saved-texts/repo';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { haptic } from '@/lib/haptics';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';

const COPY: Record<SavedTextKind, { title: string; pick: string; empty: string; message: string; icon: 'document-text-outline' | 'card-outline' }> = {
  terms: { title: 'Terms & notes', pick: 'Choose terms', empty: 'No saved terms yet', message: 'Save your usual terms once — payment terms, warranty, thank-you note — and add them to any document in one tap.', icon: 'document-text-outline' },
  payment: { title: 'Payment methods', pick: 'Choose payment details', empty: 'No payment methods yet', message: 'Save how customers can pay you — bank transfer, mobile wallet, cash on delivery — and print it on invoices.', icon: 'card-outline' },
};

/** Saved terms or payment details. With documentId, a tap puts the text on that draft. */
export default function SavedTexts() {
  const { kind = 'terms', documentId } = useLocalSearchParams<{ kind?: SavedTextKind; documentId?: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const c = COPY[kind];
  const q = useLiveQuery(() => listSavedTexts(db, ws.id, kind), ['saved_texts'], [db, ws.id, kind]);
  const add = () => router.push({ pathname: '/texts/edit', params: { kind } });
  const [pick] = useAction(async (id: string) => {
    const t = q.data?.find((x) => x.id === id);
    if (!t) return;
    if (!documentId) return router.push({ pathname: '/texts/edit', params: { kind, id } });
    await updateDraft(db, ws.id, documentId, kind === 'terms' ? { notes: t.body } : { payment_instructions: t.body });
    haptic('success');
    router.back();
  });
  const rows = q.data ?? [];
  return (
    <Screen>
      <Stack.Screen options={{ headerRight: () => <HeaderAction label="New" onPress={add} /> }} />
      <PageHeader title={documentId ? c.pick : c.title} subtitle={documentId ? 'Tap one to put it on this document. You can still edit it there.' : undefined} />
      {rows.length ? (
        <ListGroup>
          {rows.map((t, i) => (
            <LedgerRow key={t.id} title={t.title} meta={t.body.replace(/\s+/g, ' ').slice(0, 90)} onPress={() => pick(t.id)} chevron={!documentId} divider={i < rows.length - 1} />
          ))}
        </ListGroup>
      ) : q.data ? (
        <EmptyState icon={c.icon} title={c.empty} message={c.message} action="Add one" onAction={add} />
      ) : null}
      {documentId && rows.length ? <LedgerRow icon="add" title="New" onPress={add} divider={false} /> : null}
      {!documentId && rows.length ? <InfoNote>Documents keep their own copy, so editing or deleting here never changes a document you already made.</InfoNote> : null}
    </Screen>
  );
}
