import { z } from 'zod';

import { emitChange } from '@/db/events';
import type { Db } from '@/db/types';
import { logActivity } from '@/features/activity/repo';
import { nowIso } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import { likePattern, optionalEmail, optionalText, parseInput } from '@/lib/validation';

export interface Customer {
  id: string;
  workspace_id: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  shipping_address: string | null;
  tax_id: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerNote {
  id: string;
  workspace_id: string;
  customer_id: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export const customerInputSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  company: optionalText(120),
  email: optionalEmail,
  phone: optionalText(40),
  address: optionalText(500),
  shipping_address: optionalText(500),
  tax_id: optionalText(60),
});
export type CustomerInput = z.input<typeof customerInputSchema>;

export async function listCustomers(
  db: Db,
  workspaceId: string,
  opts: { search?: string; includeArchived?: boolean; archivedOnly?: boolean } = {},
): Promise<Customer[]> {
  const params: string[] = [workspaceId];
  let where = 'workspace_id = ?';
  if (opts.archivedOnly) where += ' AND archived_at IS NOT NULL';
  else if (!opts.includeArchived) where += ' AND archived_at IS NULL';
  const q = opts.search?.trim();
  if (q) {
    where += " AND (name LIKE ? ESCAPE '\\' OR company LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\')";
    const p = likePattern(q);
    params.push(p, p, p, p);
  }
  return db.all<Customer>(`SELECT * FROM customers WHERE ${where} ORDER BY name COLLATE NOCASE`, params);
}

export async function countActiveCustomers(db: Db, workspaceId: string): Promise<number> {
  const r = await db.get<{ n: number }>(
    'SELECT COUNT(*) AS n FROM customers WHERE workspace_id = ? AND archived_at IS NULL',
    [workspaceId],
  );
  return r?.n ?? 0;
}

export async function getCustomer(db: Db, id: string): Promise<Customer | null> {
  return db.get<Customer>('SELECT * FROM customers WHERE id = ?', [id]);
}

export async function requireCustomer(db: Db, workspaceId: string, id: string): Promise<Customer> {
  const c = await db.get<Customer>('SELECT * FROM customers WHERE id = ? AND workspace_id = ?', [id, workspaceId]);
  if (!c) throw new AppError('not_found', 'Customer not found');
  return c;
}

/** Case-insensitive match on full name, first name or company; used by the assistant. */
export async function findCustomersByName(db: Db, workspaceId: string, name: string): Promise<Customer[]> {
  const n = name.trim().toLowerCase();
  if (!n) return [];
  const rows = await db.all<Customer>(
    "SELECT * FROM customers WHERE workspace_id = ? AND archived_at IS NULL AND (lower(name) = ? OR lower(name) LIKE ? ESCAPE '\\' OR lower(company) = ?) ORDER BY name COLLATE NOCASE",
    [workspaceId, n, `${n.replace(/[\\%_]/g, (c) => `\\${c}`)} %`, n],
  );
  // Exact full-name matches win over first-name matches.
  const exact = rows.filter((r) => r.name.toLowerCase() === n);
  return exact.length ? exact : rows;
}

export async function createCustomer(db: Db, workspaceId: string, input: CustomerInput): Promise<Customer> {
  const v = parseInput(customerInputSchema, input);
  const id = newId();
  const now = nowIso();
  await db.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO customers (id, workspace_id, name, company, email, phone, address, shipping_address, tax_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, workspaceId, v.name, v.company ?? null, v.email ?? null, v.phone ?? null, v.address ?? null, v.shipping_address ?? null, v.tax_id ?? null, now, now],
    );
    await logActivity(tx, { workspaceId, entityType: 'customer', entityId: id, customerId: id, kind: 'customer.created', summary: `Added customer ${v.name}` });
  });
  emitChange('customers', 'activity_events');
  return (await getCustomer(db, id))!;
}

export async function updateCustomer(db: Db, workspaceId: string, id: string, input: CustomerInput): Promise<Customer> {
  const current = await requireCustomer(db, workspaceId, id);
  const v = parseInput(customerInputSchema, input);
  // Fields the caller didn't send (e.g. the assistant) keep their value.
  const keep = <K extends 'shipping_address' | 'tax_id'>(k: K) => (k in input ? v[k] ?? null : current[k]);
  await db.transaction(async (tx) => {
    await tx.run(
      'UPDATE customers SET name = ?, company = ?, email = ?, phone = ?, address = ?, shipping_address = ?, tax_id = ?, updated_at = ? WHERE id = ? AND workspace_id = ?',
      [v.name, v.company ?? null, v.email ?? null, v.phone ?? null, v.address ?? null, keep('shipping_address'), keep('tax_id'), nowIso(), id, workspaceId],
    );
    await logActivity(tx, { workspaceId, entityType: 'customer', entityId: id, customerId: id, kind: 'customer.updated', summary: `Updated ${v.name}` });
  });
  emitChange('customers', 'activity_events');
  return (await getCustomer(db, id))!;
}

export async function setCustomerArchived(db: Db, workspaceId: string, id: string, archived: boolean): Promise<void> {
  const c = await requireCustomer(db, workspaceId, id);
  await db.transaction(async (tx) => {
    await tx.run('UPDATE customers SET archived_at = ?, updated_at = ? WHERE id = ?', [archived ? nowIso() : null, nowIso(), id]);
    await logActivity(tx, {
      workspaceId, entityType: 'customer', entityId: id, customerId: id,
      kind: archived ? 'customer.archived' : 'customer.restored',
      summary: archived ? `Archived ${c.name}` : `Restored ${c.name}`,
    });
  });
  emitChange('customers', 'activity_events');
}

export interface CustomerDependencies {
  documents: number;
  issuedDocuments: number;
  tasks: number;
  notes: number;
}

export async function customerDependencies(db: Db, id: string): Promise<CustomerDependencies> {
  const r = await db.get<CustomerDependencies>(
    `SELECT
       (SELECT COUNT(*) FROM documents WHERE customer_id = ?) AS documents,
       (SELECT COUNT(*) FROM documents WHERE customer_id = ? AND status <> 'draft') AS issuedDocuments,
       (SELECT COUNT(*) FROM tasks WHERE customer_id = ?) AS tasks,
       (SELECT COUNT(*) FROM customer_notes WHERE customer_id = ?) AS notes`,
    [id, id, id, id],
  );
  return r ?? { documents: 0, issuedDocuments: 0, tasks: 0, notes: 0 };
}

/**
 * Permanently deletes a customer with their notes, tasks and draft documents.
 * Refused when issued documents exist (financial history must be preserved — archive instead).
 * Returns the notification ids of deleted tasks so the caller can cancel them.
 */
export async function deleteCustomer(db: Db, workspaceId: string, id: string): Promise<{ cancelledNotificationIds: string[] }> {
  await requireCustomer(db, workspaceId, id);
  const deps = await customerDependencies(db, id);
  if (deps.issuedDocuments > 0) {
    throw new AppError('conflict', 'This customer has issued quotes or invoices. Archive them instead to keep your financial records intact.', { ...deps });
  }
  let ids: string[] = [];
  await db.transaction(async (tx) => {
    const rows = await tx.all<{ notification_id: string | null }>('SELECT notification_id FROM tasks WHERE customer_id = ?', [id]);
    ids = rows.map((r) => r.notification_id).filter((x): x is string => !!x);
    const drafts = await tx.all<{ id: string }>("SELECT id FROM documents WHERE customer_id = ? AND status = 'draft'", [id]);
    for (const d of drafts) {
      await tx.run('UPDATE tasks SET document_id = NULL WHERE document_id = ?', [d.id]);
      await tx.run('UPDATE expenses SET document_id = NULL WHERE document_id = ?', [d.id]);
      await tx.run('DELETE FROM documents WHERE id = ?', [d.id]);
    }
    // Expenses are financial records: keep them, unlinked from the deleted customer.
    await tx.run('UPDATE expenses SET customer_id = NULL WHERE customer_id = ?', [id]);
    await tx.run('DELETE FROM customers WHERE id = ? AND workspace_id = ?', [id, workspaceId]);
  });
  emitChange('customers', 'customer_notes', 'tasks', 'documents', 'activity_events', 'expenses');
  return { cancelledNotificationIds: ids };
}

// ---------------------------------------------------------------------------
// Notes
// ---------------------------------------------------------------------------

const noteSchema = z.string().trim().min(1, 'Note cannot be empty').max(5000);

export async function listNotes(db: Db, customerId: string): Promise<CustomerNote[]> {
  return db.all<CustomerNote>('SELECT * FROM customer_notes WHERE customer_id = ? ORDER BY created_at DESC', [customerId]);
}

export async function addNote(db: Db, workspaceId: string, customerId: string, body: string): Promise<CustomerNote> {
  const c = await requireCustomer(db, workspaceId, customerId);
  const text = parseInput(noteSchema, body);
  const id = newId();
  const now = nowIso();
  await db.transaction(async (tx) => {
    await tx.run(
      'INSERT INTO customer_notes (id, workspace_id, customer_id, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [id, workspaceId, customerId, text, now, now],
    );
    await logActivity(tx, { workspaceId, entityType: 'note', entityId: id, customerId, kind: 'note.created', summary: `Note added for ${c.name}` });
  });
  emitChange('customer_notes', 'activity_events');
  return (await db.get<CustomerNote>('SELECT * FROM customer_notes WHERE id = ?', [id]))!;
}

export async function updateNote(db: Db, workspaceId: string, noteId: string, body: string): Promise<void> {
  const text = parseInput(noteSchema, body);
  const r = await db.run('UPDATE customer_notes SET body = ?, updated_at = ? WHERE id = ? AND workspace_id = ?', [text, nowIso(), noteId, workspaceId]);
  if (!r.changes) throw new AppError('not_found', 'Note not found');
  emitChange('customer_notes');
}

export async function deleteNote(db: Db, workspaceId: string, noteId: string): Promise<void> {
  await db.run('DELETE FROM customer_notes WHERE id = ? AND workspace_id = ?', [noteId, workspaceId]);
  emitChange('customer_notes');
}
