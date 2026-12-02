import type { Db } from '@/db/types';
import { nowIso } from '@/lib/dates';
import { newId } from '@/lib/ids';

export type EntityType = 'customer' | 'task' | 'document' | 'note' | 'payment' | 'assistant';

export interface ActivityEvent {
  id: string;
  workspace_id: string;
  entity_type: EntityType;
  entity_id: string;
  customer_id: string | null;
  kind: string;
  summary: string;
  amount_minor: number | null;
  currency: string | null;
  created_at: string;
}

/** Append-only audit trail shown on Today and customer timelines. Never stores secrets. */
export async function logActivity(
  db: Db,
  e: { workspaceId: string; entityType: EntityType; entityId: string; customerId?: string | null; kind: string; summary: string; amountMinor?: number | null; currency?: string | null },
): Promise<void> {
  await db.run(
    `INSERT INTO activity_events (id, workspace_id, entity_type, entity_id, customer_id, kind, summary, amount_minor, currency, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [newId(), e.workspaceId, e.entityType, e.entityId, e.customerId ?? null, e.kind, e.summary, e.amountMinor ?? null, e.currency ?? null, nowIso()],
  );
}

export async function listActivity(
  db: Db,
  workspaceId: string,
  opts: { customerId?: string; limit?: number } = {},
): Promise<ActivityEvent[]> {
  const params: (string | number)[] = [workspaceId];
  let where = 'workspace_id = ?';
  if (opts.customerId) {
    where += ' AND customer_id = ?';
    params.push(opts.customerId);
  }
  params.push(opts.limit ?? 50);
  return db.all<ActivityEvent>(
    `SELECT * FROM activity_events WHERE ${where} ORDER BY created_at DESC, rowid DESC LIMIT ?`,
    params,
  );
}
