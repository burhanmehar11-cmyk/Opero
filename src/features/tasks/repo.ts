import { z } from 'zod';

import { emitChange } from '@/db/events';
import type { Db, SqlValue } from '@/db/types';
import { logActivity } from '@/features/activity/repo';
import { nowIso } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import { optionalText, parseInput } from '@/lib/validation';

export type TaskPriority = 'low' | 'normal' | 'high';
export type TaskStatus = 'open' | 'done';

export interface Task {
  id: string;
  workspace_id: string;
  customer_id: string | null;
  document_id: string | null;
  title: string;
  notes: string | null;
  priority: TaskPriority;
  due_at: string | null;
  reminder_at: string | null;
  notification_id: string | null;
  status: TaskStatus;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskWithCustomer extends Task {
  customer_name: string | null;
}

const isoInstant = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date')
  .transform((v) => new Date(v).toISOString())
  .nullable()
  .optional();

export const taskInputSchema = z
  .object({
    title: z.string().trim().min(1, 'Give the task a title').max(200),
    notes: optionalText(2000),
    priority: z.enum(['low', 'normal', 'high']).optional(),
    customer_id: z.string().uuid().nullable().optional(),
    document_id: z.string().uuid().nullable().optional(),
    due_at: isoInstant,
    reminder_at: isoInstant,
  })
  .strict();
export type TaskInput = z.input<typeof taskInputSchema>;

export type TaskFilter = 'open' | 'overdue' | 'today' | 'upcoming' | 'done' | 'all';

const SELECT = `SELECT t.*, c.name AS customer_name FROM tasks t LEFT JOIN customers c ON c.id = t.customer_id`;

/**
 * @param dayStart / dayEnd UTC instants bounding "today" in the workspace time zone.
 */
export async function listTasks(
  db: Db,
  workspaceId: string,
  filter: TaskFilter,
  opts: { now: string; dayEnd?: string; customerId?: string; limit?: number },
): Promise<TaskWithCustomer[]> {
  const params: SqlValue[] = [workspaceId];
  let where = 't.workspace_id = ?';
  let order = "CASE WHEN t.due_at IS NULL THEN 1 ELSE 0 END, t.due_at, t.created_at";
  switch (filter) {
    case 'open':
      where += " AND t.status = 'open'";
      break;
    case 'overdue':
      where += " AND t.status = 'open' AND t.due_at IS NOT NULL AND t.due_at < ?";
      params.push(opts.now);
      break;
    case 'today':
      where += " AND t.status = 'open' AND t.due_at IS NOT NULL AND t.due_at >= ? AND t.due_at < ?";
      params.push(opts.now, opts.dayEnd ?? opts.now);
      break;
    case 'upcoming':
      where += " AND t.status = 'open' AND (t.due_at IS NULL OR t.due_at >= ?)";
      params.push(opts.now);
      break;
    case 'done':
      where += " AND t.status = 'done'";
      order = 't.completed_at DESC';
      break;
    case 'all':
      break;
  }
  if (opts.customerId) {
    where += ' AND t.customer_id = ?';
    params.push(opts.customerId);
  }
  const limit = opts.limit ? ` LIMIT ${Math.max(1, Math.floor(opts.limit))}` : '';
  return db.all<TaskWithCustomer>(`${SELECT} WHERE ${where} ORDER BY ${order}${limit}`, params);
}

export async function getTask(db: Db, id: string): Promise<TaskWithCustomer | null> {
  return db.get<TaskWithCustomer>(`${SELECT} WHERE t.id = ?`, [id]);
}

async function requireTask(db: Db, workspaceId: string, id: string): Promise<Task> {
  const t = await db.get<Task>('SELECT * FROM tasks WHERE id = ? AND workspace_id = ?', [id, workspaceId]);
  if (!t) throw new AppError('not_found', 'Task not found');
  return t;
}

async function assertCustomer(db: Db, workspaceId: string, customerId: string | null | undefined) {
  if (!customerId) return;
  const c = await db.get('SELECT id FROM customers WHERE id = ? AND workspace_id = ?', [customerId, workspaceId]);
  if (!c) throw new AppError('validation', 'Customer not found');
}

function validateTimes(v: { due_at?: string | null; reminder_at?: string | null }) {
  if (v.reminder_at && v.due_at && v.reminder_at > v.due_at) {
    throw new AppError('validation', 'Reminder must be at or before the due time');
  }
}

export async function createTask(db: Db, workspaceId: string, input: TaskInput, opts: { id?: string } = {}): Promise<Task> {
  const v = parseInput(taskInputSchema, input);
  validateTimes(v);
  const id = opts.id ?? newId();
  const now = nowIso();
  await db.transaction(async (tx) => {
    await assertCustomer(tx, workspaceId, v.customer_id);
    await tx.run(
      `INSERT INTO tasks (id, workspace_id, customer_id, document_id, title, notes, priority, due_at, reminder_at, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
      [id, workspaceId, v.customer_id ?? null, v.document_id ?? null, v.title, v.notes ?? null, v.priority ?? 'normal', v.due_at ?? null, v.reminder_at ?? null, now, now],
    );
    await logActivity(tx, { workspaceId, entityType: 'task', entityId: id, customerId: v.customer_id, kind: 'task.created', summary: `Task: ${v.title}` });
  });
  emitChange('tasks', 'activity_events');
  return (await requireTask(db, workspaceId, id))!;
}

/** Returns the previous notification id (if any) so the caller can cancel it. */
export async function updateTask(db: Db, workspaceId: string, id: string, input: TaskInput): Promise<{ task: Task; previousNotificationId: string | null }> {
  const prev = await requireTask(db, workspaceId, id);
  const v = parseInput(taskInputSchema, input);
  validateTimes(v);
  await assertCustomer(db, workspaceId, v.customer_id);
  await db.run(
    `UPDATE tasks SET title = ?, notes = ?, priority = ?, customer_id = ?, document_id = ?, due_at = ?, reminder_at = ?,
       notification_id = NULL, updated_at = ? WHERE id = ? AND workspace_id = ?`,
    [v.title, v.notes ?? null, v.priority ?? 'normal', v.customer_id ?? null, v.document_id ?? prev.document_id, v.due_at ?? null, v.reminder_at ?? null, nowIso(), id, workspaceId],
  );
  emitChange('tasks');
  return { task: await requireTask(db, workspaceId, id), previousNotificationId: prev.notification_id };
}

export async function setTaskStatus(db: Db, workspaceId: string, id: string, status: TaskStatus): Promise<{ task: Task; previousNotificationId: string | null }> {
  const prev = await requireTask(db, workspaceId, id);
  const now = nowIso();
  await db.transaction(async (tx) => {
    await tx.run(
      `UPDATE tasks SET status = ?, completed_at = ?, notification_id = CASE WHEN ? = 'done' THEN NULL ELSE notification_id END, updated_at = ? WHERE id = ?`,
      [status, status === 'done' ? now : null, status, now, id],
    );
    await logActivity(tx, {
      workspaceId, entityType: 'task', entityId: id, customerId: prev.customer_id,
      kind: status === 'done' ? 'task.completed' : 'task.reopened',
      summary: `${status === 'done' ? 'Completed' : 'Reopened'}: ${prev.title}`,
    });
  });
  emitChange('tasks', 'activity_events');
  return { task: await requireTask(db, workspaceId, id), previousNotificationId: status === 'done' ? prev.notification_id : null };
}

/** Moves due and reminder times forward by `minutes`, preserving the gap between them. */
export async function snoozeTask(db: Db, workspaceId: string, id: string, minutes: number, now = new Date()): Promise<{ task: Task; previousNotificationId: string | null }> {
  const prev = await requireTask(db, workspaceId, id);
  const base = prev.due_at && new Date(prev.due_at) > now ? new Date(prev.due_at) : now;
  const due = new Date(base.getTime() + minutes * 60_000);
  let reminder: Date | null = null;
  if (prev.reminder_at) {
    const gap = prev.due_at ? new Date(prev.due_at).getTime() - new Date(prev.reminder_at).getTime() : 0;
    reminder = new Date(due.getTime() - Math.max(gap, 0));
    if (reminder < now) reminder = due;
  }
  return updateTask(db, workspaceId, id, {
    title: prev.title,
    notes: prev.notes,
    priority: prev.priority,
    customer_id: prev.customer_id,
    document_id: prev.document_id,
    due_at: due.toISOString(),
    reminder_at: reminder?.toISOString() ?? null,
  });
}

export async function setTaskNotificationId(db: Db, id: string, notificationId: string | null): Promise<void> {
  await db.run('UPDATE tasks SET notification_id = ? WHERE id = ?', [notificationId, id]);
}

export async function deleteTask(db: Db, workspaceId: string, id: string): Promise<{ previousNotificationId: string | null }> {
  const prev = await requireTask(db, workspaceId, id);
  await db.run('DELETE FROM tasks WHERE id = ? AND workspace_id = ?', [id, workspaceId]);
  emitChange('tasks');
  return { previousNotificationId: prev.notification_id };
}

/** Open tasks whose reminder is still in the future (for re-scheduling after restore/reinstall). */
export async function futureReminders(db: Db, workspaceId: string, now: string): Promise<Task[]> {
  return db.all<Task>(
    "SELECT * FROM tasks WHERE workspace_id = ? AND status = 'open' AND reminder_at IS NOT NULL AND reminder_at > ?",
    [workspaceId, now],
  );
}
