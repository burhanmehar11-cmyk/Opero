import { router } from 'expo-router';

import { createDraft, type DocumentType } from '@/features/documents/repo';
import { todayLocal } from '@/lib/dates';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';

import { useAction } from './use-action';

/** Creates an empty draft and opens its editor. */
export function useCreateDocument() {
  const db = useDb();
  const ws = useWorkspace();
  return useAction(async (type: DocumentType, customerId?: string | null) => {
    const id = await createDraft(db, ws, { type, customerId: customerId ?? null }, { today: todayLocal(ws.timezone) });
    router.push(`/documents/${id}`);
  });
}
