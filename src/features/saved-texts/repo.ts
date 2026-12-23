import { z } from 'zod';

import { emitChange } from '@/db/events';
import type { Db } from '@/db/types';
import { nowIso } from '@/lib/dates';
import { newId } from '@/lib/ids';
import { parseInput } from '@/lib/validation';

/** Reusable terms & notes and payment instructions, picked into any quote or invoice. */
export type SavedTextKind = 'terms' | 'payment';

export interface SavedText {
  id: string;
  workspace_id: string;
  kind: SavedTextKind;
  title: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export const savedTextSchema = z
  .object({
    kind: z.enum(['terms', 'payment']),
    title: z.string().trim().min(1, 'Give it a short name').max(80),
    body: z.string().trim().min(1, 'Write the text').max(2000),
  })
  .strict();

export function listSavedTexts(db: Db, workspaceId: string, kind: SavedTextKind): Promise<SavedText[]> {
  return db.all<SavedText>('SELECT * FROM saved_texts WHERE workspace_id = ? AND kind = ? ORDER BY title COLLATE NOCASE', [workspaceId, kind]);
}

export function getSavedText(db: Db, workspaceId: string, id: string): Promise<SavedText | null> {
  return db.get<SavedText>('SELECT * FROM saved_texts WHERE id = ? AND workspace_id = ?', [id, workspaceId]);
}

export async function saveSavedText(db: Db, workspaceId: string, input: z.input<typeof savedTextSchema>, id?: string): Promise<string> {
  const v = parseInput(savedTextSchema, input);
  const now = nowIso();
  if (id) {
    await db.run('UPDATE saved_texts SET title = ?, body = ?, updated_at = ? WHERE id = ? AND workspace_id = ?', [v.title, v.body, now, id, workspaceId]);
  } else {
    id = newId();
    await db.run('INSERT INTO saved_texts (id, workspace_id, kind, title, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [id, workspaceId, v.kind, v.title, v.body, now, now]);
  }
  emitChange('saved_texts');
  return id;
}

/** Documents keep their own copy of the text, so deleting never changes a document. */
export async function deleteSavedText(db: Db, workspaceId: string, id: string): Promise<void> {
  await db.run('DELETE FROM saved_texts WHERE id = ? AND workspace_id = ?', [id, workspaceId]);
  emitChange('saved_texts');
}
