import { emitChange } from '@/db/events';
import type { Db } from '@/db/types';
import { logActivity } from '@/features/activity/repo';
import { createDraft, getDocument, updateDraft } from '@/features/documents/repo';
import type { Workspace } from '@/features/workspace/repo';
import { addDaysLocal, addMonthsLocal, isValidLocalDate, nowIso, type LocalDate } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';

/**
 * Recurring invoices: on each scheduled date Opero copies an issued invoice into a new
 * draft. Drafts are never issued or sent automatically — the owner checks and issues them.
 */
export type Frequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export type RecurringStatus = 'active' | 'paused' | 'ended';

export const FREQUENCY_LABEL: Record<Frequency, string> = { weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Every 3 months', yearly: 'Yearly' };

export interface RecurringInvoice {
  id: string;
  workspace_id: string;
  template_document_id: string;
  frequency: Frequency;
  start_on: LocalDate;
  end_on: LocalDate | null;
  run_count: number;
  next_run_on: LocalDate | null;
  status: RecurringStatus;
  created_at: string;
  updated_at: string;
}

export interface RecurringListItem extends RecurringInvoice {
  template_number: string | null;
  customer_name: string | null;
  currency: string;
  total_minor: number;
  title: string | null;
}

/** The k-th occurrence (k = 0 is the start), always computed from the start date so month ends don't drift. */
export function occurrence(start: LocalDate, frequency: Frequency, k: number): LocalDate {
  switch (frequency) {
    case 'weekly': return addDaysLocal(start, 7 * k);
    case 'monthly': return addMonthsLocal(start, k);
    case 'quarterly': return addMonthsLocal(start, 3 * k);
    case 'yearly': return addMonthsLocal(start, 12 * k);
  }
}

export async function listRecurring(db: Db, workspaceId: string): Promise<RecurringListItem[]> {
  return db.all<RecurringListItem>(
    `SELECT r.*, d.number AS template_number, c.name AS customer_name, d.currency, d.total_minor, d.title
     FROM recurring_invoices r JOIN documents d ON d.id = r.template_document_id LEFT JOIN customers c ON c.id = d.customer_id
     WHERE r.workspace_id = ? ORDER BY CASE r.status WHEN 'active' THEN 0 WHEN 'paused' THEN 1 ELSE 2 END, r.next_run_on, r.created_at`,
    [workspaceId],
  );
}

export async function createRecurring(db: Db, workspaceId: string, templateId: string, input: { frequency: Frequency; startOn: LocalDate; endOn?: LocalDate | null }, today: LocalDate): Promise<string> {
  if (!isValidLocalDate(input.startOn)) throw new AppError('validation', 'Choose a start date');
  if (input.startOn < today) throw new AppError('validation', 'The first draft can’t be in the past', { field: 'startOn' });
  if (input.endOn && (!isValidLocalDate(input.endOn) || input.endOn < input.startOn)) throw new AppError('validation', 'The end date must be after the first draft', { field: 'endOn' });
  const id = newId();
  await db.transaction(async (tx) => {
    const t = await tx.get<{ type: string; status: string; number: string | null; customer_id: string | null }>(
      'SELECT type, status, number, customer_id FROM documents WHERE id = ? AND workspace_id = ?', [templateId, workspaceId]);
    if (!t) throw new AppError('not_found', 'Invoice not found');
    if (t.type !== 'invoice' || !['issued', 'sent'].includes(t.status)) throw new AppError('validation', 'Only issued invoices can repeat.');
    const existing = await tx.get("SELECT 1 FROM recurring_invoices WHERE template_document_id = ? AND status != 'ended'", [templateId]);
    if (existing) throw new AppError('conflict', `Invoice ${t.number} already repeats. Open Recurring invoices to change it.`);
    const now = nowIso();
    await tx.run(
      `INSERT INTO recurring_invoices (id, workspace_id, template_document_id, frequency, start_on, end_on, run_count, next_run_on, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, 'active', ?, ?)`,
      [id, workspaceId, templateId, input.frequency, input.startOn, input.endOn ?? null, input.startOn, now, now],
    );
    await logActivity(tx, { workspaceId, entityType: 'document', entityId: templateId, customerId: t.customer_id, kind: 'recurring.created', summary: `Invoice ${t.number} set to repeat ${FREQUENCY_LABEL[input.frequency].toLowerCase()}` });
  });
  emitChange('recurring_invoices', 'activity_events');
  return id;
}

/** Pause, resume or end a schedule. Resuming skips missed dates instead of creating a backlog. */
export async function setRecurringStatus(db: Db, workspaceId: string, id: string, status: RecurringStatus, today: LocalDate): Promise<void> {
  await db.transaction(async (tx) => {
    const r = await tx.get<RecurringInvoice>('SELECT * FROM recurring_invoices WHERE id = ? AND workspace_id = ?', [id, workspaceId]);
    if (!r) throw new AppError('not_found', 'Schedule not found');
    if (r.status === 'ended') throw new AppError('conflict', 'This schedule has ended. Repeat the invoice again to start a new one.');
    let runCount = r.run_count;
    let next = r.next_run_on;
    if (status === 'active') {
      while (occurrence(r.start_on, r.frequency, runCount) < today) runCount++;
      next = occurrence(r.start_on, r.frequency, runCount);
      if (r.end_on && next > r.end_on) status = 'ended';
    }
    await tx.run('UPDATE recurring_invoices SET status = ?, run_count = ?, next_run_on = ?, updated_at = ? WHERE id = ?',
      [status, runCount, status === 'ended' ? null : next, nowIso(), id]);
  });
  emitChange('recurring_invoices');
}

/**
 * Creates the drafts that are due (at most `max` per schedule per run, oldest first).
 * Safe to call repeatedly: each occurrence creates one draft (unique index on
 * recurring_id + recurring_run_on).
 */
export async function runDueRecurring(db: Db, ws: Workspace, today: LocalDate, opts: { max?: number } = {}): Promise<string[]> {
  const max = opts.max ?? 12;
  const due = await db.all<RecurringInvoice>(
    "SELECT * FROM recurring_invoices WHERE workspace_id = ? AND status = 'active' AND next_run_on IS NOT NULL AND next_run_on <= ? ORDER BY next_run_on",
    [ws.id, today],
  );
  const created: string[] = [];
  for (const r of due) {
    await db.transaction(async (tx) => {
      const fresh = await tx.get<RecurringInvoice>('SELECT * FROM recurring_invoices WHERE id = ?', [r.id]);
      if (!fresh || fresh.status !== 'active' || !fresh.next_run_on) return;
      const template = await getDocument(tx, fresh.template_document_id);
      let runCount = fresh.run_count;
      let status: RecurringStatus = 'active';
      if (!template || template.status === 'void' || template.status === 'draft') {
        status = 'ended';
      } else {
        let made = 0;
        for (;;) {
          const runOn = occurrence(fresh.start_on, fresh.frequency, runCount);
          if (runOn > today || made >= max) break;
          if (fresh.end_on && runOn > fresh.end_on) break;
          const exists = await tx.get('SELECT 1 FROM documents WHERE recurring_id = ? AND recurring_run_on = ?', [fresh.id, runOn]);
          if (!exists) {
            const customerActive = template.customer_id ? await tx.get('SELECT 1 FROM customers WHERE id = ? AND archived_at IS NULL', [template.customer_id]) : null;
            const docId = await createDraft(tx, ws, {
              type: 'invoice',
              customerId: customerActive ? template.customer_id : null,
              currency: template.currency,
              title: template.title,
              issueDate: runOn,
              items: template.items.map((i) => ({ description: i.description, quantity_milli: i.quantity_milli, unit_price_minor: i.unit_price_minor, tax_rate_bp: i.tax_rate_bp, cost_minor: i.cost_minor })),
            }, { today });
            await updateDraft(tx, ws.id, docId, { discount_type: template.discount_type, discount_value: template.discount_value, notes: template.notes });
            await tx.run('UPDATE documents SET recurring_id = ?, recurring_run_on = ? WHERE id = ?', [fresh.id, runOn, docId]);
            await logActivity(tx, { workspaceId: ws.id, entityType: 'document', entityId: docId, customerId: template.customer_id, kind: 'recurring.drafted', summary: `Recurring invoice drafted from ${template.number}`, amountMinor: template.total_minor, currency: template.currency });
            created.push(docId);
            made++;
          }
          runCount++;
        }
        const next = occurrence(fresh.start_on, fresh.frequency, runCount);
        if (fresh.end_on && next > fresh.end_on) status = 'ended';
      }
      await tx.run('UPDATE recurring_invoices SET run_count = ?, next_run_on = ?, status = ?, updated_at = ? WHERE id = ?',
        [runCount, status === 'ended' ? null : occurrence(fresh.start_on, fresh.frequency, runCount), status, nowIso(), fresh.id]);
    });
  }
  if (due.length) emitChange('recurring_invoices', 'documents', 'document_items', 'activity_events');
  return created;
}
