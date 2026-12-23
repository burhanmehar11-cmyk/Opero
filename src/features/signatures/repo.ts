import { emitChange } from '@/db/events';
import type { Db } from '@/db/types';
import { nowIso } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';

import { parseStrokes, serializeStrokes, type SignatureStrokes } from './art';

export interface SignatureRow {
  id: string;
  workspace_id: string;
  kind: 'drawn' | 'image';
  strokes: string | null;
  image_uri: string | null;
  is_default: 0 | 1;
  created_at: string;
  updated_at: string;
}

export function listSignatures(db: Db, workspaceId: string): Promise<SignatureRow[]> {
  return db.all<SignatureRow>('SELECT * FROM signatures WHERE workspace_id = ? ORDER BY is_default DESC, created_at DESC', [workspaceId]);
}

export async function getSignature(db: Db, workspaceId: string, id: string | null | undefined): Promise<SignatureRow | null> {
  if (!id) return null;
  return (await db.get<SignatureRow>('SELECT * FROM signatures WHERE workspace_id = ? AND id = ?', [workspaceId, id])) ?? null;
}

export async function getDefaultSignature(db: Db, workspaceId: string): Promise<SignatureRow | null> {
  return (await db.get<SignatureRow>('SELECT * FROM signatures WHERE workspace_id = ? AND is_default = 1 LIMIT 1', [workspaceId])) ?? null;
}

/** Saves a signature. The first one becomes the default for new documents. */
export async function createSignature(db: Db, workspaceId: string, input: { strokes: SignatureStrokes } | { imageUri: string }): Promise<string> {
  const id = newId();
  const now = nowIso();
  let strokes: string | null = null;
  let image: string | null = null;
  if ('strokes' in input) {
    strokes = serializeStrokes(input.strokes);
    if (!parseStrokes(strokes)) throw new AppError('validation', 'Draw your signature first');
  } else {
    image = input.imageUri.trim();
    if (!image) throw new AppError('validation', 'Choose an image');
  }
  await db.transaction(async (tx) => {
    const has = await tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM signatures WHERE workspace_id = ?', [workspaceId]);
    await tx.run(
      'INSERT INTO signatures (id, workspace_id, kind, strokes, image_uri, is_default, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [id, workspaceId, strokes ? 'drawn' : 'image', strokes, image, has?.n ? 0 : 1, now, now],
    );
  });
  emitChange('signatures');
  return id;
}

export async function setDefaultSignature(db: Db, workspaceId: string, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.run('UPDATE signatures SET is_default = 0, updated_at = ? WHERE workspace_id = ? AND is_default = 1', [nowIso(), workspaceId]);
    await tx.run('UPDATE signatures SET is_default = 1, updated_at = ? WHERE workspace_id = ? AND id = ?', [nowIso(), workspaceId, id]);
  });
  emitChange('signatures');
}

/**
 * Deletes a saved signature. Drafts that used it lose it; issued documents keep printing
 * it, so a signature used on an issued document can't be deleted.
 */
export async function deleteSignature(db: Db, workspaceId: string, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const used = await tx.get<{ n: number }>("SELECT COUNT(*) AS n FROM documents WHERE workspace_id = ? AND signature_id = ? AND status <> 'draft'", [workspaceId, id]);
    if (used?.n) throw new AppError('conflict', 'This signature is on issued documents, so it is kept. You can choose another default.');
    const row = await tx.get<{ is_default: number }>('SELECT is_default FROM signatures WHERE workspace_id = ? AND id = ?', [workspaceId, id]);
    await tx.run("UPDATE documents SET signature_id = NULL, updated_at = ? WHERE workspace_id = ? AND signature_id = ? AND status = 'draft'", [nowIso(), workspaceId, id]);
    await tx.run('DELETE FROM signatures WHERE workspace_id = ? AND id = ?', [workspaceId, id]);
    if (row?.is_default) {
      await tx.run('UPDATE signatures SET is_default = 1 WHERE id = (SELECT id FROM signatures WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 1)', [workspaceId]);
    }
  });
  emitChange('signatures', 'documents');
}
