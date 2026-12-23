import { z } from 'zod';

import { ALL_TABLES, emitChange } from '@/db/events';
import { SCHEMA_VERSION } from '@/db/schema';
import type { Db, SqlValue } from '@/db/types';
import { nowIso } from '@/lib/dates';
import { AppError } from '@/lib/errors';

/**
 * Versioned JSON backup of all local data. Restoring replaces everything on the device
 * after validation, in one transaction, preserving IDs, amounts, statuses and links.
 * Backups contain business and customer data — the user chooses where to save them.
 */
export const BACKUP_FORMAT = 'opero-backup';
export const BACKUP_VERSION = 1;

/** Tables in foreign-key order (parents first). */
const TABLES = [
  'workspaces',
  'document_counters',
  'customers',
  'customer_notes',
  'signatures',
  'catalog_items',
  'saved_texts',
  'documents',
  'document_items',
  'document_attachments',
  'payment_records',
  'recurring_invoices',
  'expenses',
  'tasks',
  'activity_events',
  'assistant_requests',
  'usage_events',
  'app_settings',
] as const;
/** Tables added after backup v1 shipped; missing in older files and treated as empty. */
const OPTIONAL_TABLES = new Set<string>(['usage_events', 'recurring_invoices', 'expenses', 'signatures', 'catalog_items', 'document_attachments', 'saved_texts']);
type BackupTable = (typeof TABLES)[number];

const row = z.record(z.string(), z.union([z.string(), z.number(), z.null()]));

export const backupSchema = z
  .object({
    format: z.literal(BACKUP_FORMAT),
    version: z.literal(BACKUP_VERSION),
    schema_version: z.number().int().min(1),
    exported_at: z.string(),
    app: z.string(),
    data: z.object(Object.fromEntries(TABLES.map((t) => [t, OPTIONAL_TABLES.has(t) ? z.array(row).default([]) : z.array(row)])) as Record<BackupTable, z.ZodArray<typeof row>>).strict(),
  })
  .strict();
export type Backup = z.infer<typeof backupSchema>;

export async function exportBackup(db: Db, appVersion: string): Promise<Backup> {
  const data = {} as Backup['data'];
  for (const t of TABLES) {
    const rows = await db.all<Record<string, SqlValue>>(`SELECT * FROM ${t}`);
    // Notification ids are device-specific; they are recreated after restore.
    data[t] = t === 'tasks' ? rows.map((r) => ({ ...r, notification_id: null })) : rows;
  }
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, schema_version: SCHEMA_VERSION, exported_at: nowIso(), app: appVersion, data };
}

export interface BackupSummary {
  exportedAt: string;
  workspaceName: string | null;
  customers: number;
  documents: number;
  tasks: number;
}

/** Parses and validates a backup file. Throws AppError('validation') with a clear reason. */
export function readBackup(json: string): { backup: Backup; summary: BackupSummary } {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new AppError('validation', 'This file is not a valid Opero backup (not JSON).');
  }
  const r = backupSchema.safeParse(raw);
  if (!r.success) {
    const issue = r.error.issues[0];
    throw new AppError('validation', `This file is not a valid Opero backup (${issue?.path.join('.') || 'format'}: ${issue?.message}).`);
  }
  const b = r.data;
  if (b.schema_version > SCHEMA_VERSION) {
    throw new AppError('validation', 'This backup was made by a newer version of Opero. Update the app, then restore.');
  }
  if (b.data.workspaces.length !== 1) throw new AppError('validation', 'The backup must contain exactly one workspace.');
  return {
    backup: b,
    summary: {
      exportedAt: b.exported_at,
      workspaceName: (b.data.workspaces[0]?.name as string) ?? null,
      customers: b.data.customers.length,
      documents: b.data.documents.length,
      tasks: b.data.tasks.length,
    },
  };
}

const IDENT = /^[a-z_][a-z0-9_]*$/;

/**
 * Replaces all local data with the backup. Runs in one transaction with foreign keys on,
 * so a backup with broken relationships is rejected and the current data stays untouched.
 */
export async function restoreBackup(db: Db, backup: Backup): Promise<void> {
  await db.transaction(async (tx) => {
    for (const t of [...TABLES].reverse()) await tx.run(`DELETE FROM ${t}`);
    for (const t of TABLES) {
      const columns = (await tx.all<{ name: string }>(`PRAGMA table_info(${t})`)).map((c) => c.name);
      for (const r of backup.data[t]) {
        const cols = Object.keys(r).filter((c) => IDENT.test(c));
        const unknown = cols.filter((c) => !columns.includes(c));
        if (unknown.length) throw new AppError('validation', `Backup has unknown column ${t}.${unknown[0]}`);
        const values = cols.map((c) => r[c] ?? null);
        try {
          await tx.run(`INSERT INTO ${t} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`, values);
        } catch (e) {
          throw new AppError('validation', `Backup data is inconsistent (${t}): ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    }
    const fk = await tx.all('PRAGMA foreign_key_check');
    if (fk.length) throw new AppError('validation', 'Backup has records that reference missing data.');
  });
  emitChange(...ALL_TABLES);
}

/** Deletes every local record (workspace, customers, documents, settings). Irreversible. */
export async function eraseAllData(db: Db): Promise<void> {
  await db.transaction(async (tx) => {
    for (const t of [...TABLES].reverse()) await tx.run(`DELETE FROM ${t}`);
  });
  emitChange(...ALL_TABLES);
}
