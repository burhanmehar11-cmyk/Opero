import { emitChange } from '@/db/events';
import type { Db } from '@/db/types';
import { logActivity } from '@/features/activity/repo';
import { nowIso, type LocalDate } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import type { Workspace } from '@/features/workspace/repo';
import { addNote, createCustomer } from '@/features/customers/repo';
import { createDraft } from '@/features/documents/repo';
import { createTask } from '@/features/tasks/repo';

import { PARSER_ID } from './parser';
import { isWriteAction, validateProposal, type CustomerRef, type Proposal } from './schema';

export interface CreatedRecord {
  type: 'customer' | 'task' | 'quote' | 'invoice' | 'note';
  id: string;
  /** Route to open the record. */
  href: string;
  label: string;
}

export interface ConfirmResult {
  requestId: string;
  created: CreatedRecord[];
  /** True when this idempotency key was already confirmed and nothing new was written. */
  replayed: boolean;
}

export interface ConfirmInput {
  idempotencyKey: string;
  inputText: string;
  source: 'text' | 'voice';
  proposal: Proposal;
  storeInput: boolean;
  today: LocalDate;
}

/**
 * Commits the user-approved actions in ONE transaction: either everything is created or
 * nothing is. The idempotency key (generated when the preview was shown) makes retries and
 * double taps return the original result instead of writing duplicates.
 */
export async function confirmProposal(db: Db, ws: Workspace, input: ConfirmInput): Promise<ConfirmResult> {
  const existing = await db.get<{ id: string; status: string; result_json: string | null }>(
    'SELECT id, status, result_json FROM assistant_requests WHERE idempotency_key = ?',
    [input.idempotencyKey],
  );
  if (existing?.status === 'confirmed' && existing.result_json) {
    return { requestId: existing.id, created: JSON.parse(existing.result_json) as CreatedRecord[], replayed: true };
  }

  const v = validateProposal(input.proposal);
  if (!v.ok) throw new AppError('validation', `The proposal is invalid: ${v.error}`);
  const proposal = v.proposal;
  const writes = proposal.actions.filter(isWriteAction);
  if (!writes.length) throw new AppError('validation', 'There is nothing to save.');
  for (const a of writes) {
    if ('customer' in a && a.customer?.kind === 'unresolved') {
      throw new AppError('validation', `Choose which "${a.customer.name}" you mean before confirming.`);
    }
    if (a.type === 'create_note' && !a.customer) throw new AppError('validation', 'Choose a customer for the note.');
  }

  const requestId = existing?.id ?? newId();
  const created: CreatedRecord[] = [];

  await db.transaction(async (tx) => {
    // Re-check inside the transaction to close the race between two quick taps.
    const again = await tx.get<{ status: string }>('SELECT status FROM assistant_requests WHERE idempotency_key = ?', [input.idempotencyKey]);
    if (again?.status === 'confirmed') throw new AppError('conflict', 'This request was already confirmed.');

    const newCustomerIds = new Map<string, string>();
    const documentIds = new Map<string, string>();
    const resolveCustomer = (ref: CustomerRef | null): string | null => {
      if (!ref) return null;
      if (ref.kind === 'existing') return ref.id;
      if (ref.kind === 'new') {
        const id = newCustomerIds.get(ref.ref);
        if (!id) throw new AppError('validation', `${ref.name} isn't being created — tick "New customer" or pick an existing customer.`);
        return id;
      }
      throw new AppError('validation', `Choose which "${ref.name}" you mean.`);
    };
    const assertCustomerExists = async (id: string | null) => {
      if (!id) return;
      const row = await tx.get('SELECT id FROM customers WHERE id = ? AND workspace_id = ?', [id, ws.id]);
      if (!row) throw new AppError('validation', 'A linked customer no longer exists.');
    };

    for (const a of writes) {
      switch (a.type) {
        case 'create_customer': {
          const c = await createCustomer(tx, ws.id, { name: a.name, company: a.company, email: a.email, phone: a.phone });
          newCustomerIds.set(a.ref, c.id);
          created.push({ type: 'customer', id: c.id, href: `/customers/${c.id}`, label: c.name });
          break;
        }
        case 'create_quote_draft':
        case 'create_invoice_draft': {
          const customerId = resolveCustomer(a.customer);
          await assertCustomerExists(customerId);
          const type = a.type === 'create_quote_draft' ? 'quote' : 'invoice';
          const id = await createDraft(tx, ws, {
            type,
            customerId,
            currency: a.currency,
            title: a.title,
            items: a.items.map((i) => ({ ...i, tax_rate_bp: ws.default_tax_rate_bp })),
          }, { today: input.today });
          documentIds.set(a.ref, id);
          created.push({ type, id, href: `/documents/${id}`, label: `${type === 'quote' ? 'Quote' : 'Invoice'} draft${a.customer ? ` for ${a.customer.name}` : ''}` });
          break;
        }
        case 'create_task': {
          const customerId = resolveCustomer(a.customer);
          await assertCustomerExists(customerId);
          const documentId = a.document_ref ? documentIds.get(a.document_ref) ?? null : null;
          const t = await createTask(tx, ws.id, { title: a.title, due_at: a.due_at, reminder_at: a.reminder_at, customer_id: customerId, document_id: documentId });
          created.push({ type: 'task', id: t.id, href: `/tasks/${t.id}`, label: t.title });
          break;
        }
        case 'create_note': {
          const customerId = resolveCustomer(a.customer)!;
          const n = await addNote(tx, ws.id, customerId, a.body);
          created.push({ type: 'note', id: n.id, href: `/customers/${customerId}`, label: `Note for ${a.customer.name}` });
          break;
        }
      }
    }

    const now = nowIso();
    const params = [
      input.storeInput ? input.inputText.slice(0, 2000) : '',
      PARSER_ID,
      JSON.stringify(proposal),
      JSON.stringify(created),
      now,
    ];
    if (existing) {
      await tx.run(
        "UPDATE assistant_requests SET input_text = ?, parser = ?, proposal_json = ?, status = 'confirmed', result_json = ?, confirmed_at = ? WHERE id = ?",
        [...params, requestId],
      );
    } else {
      await tx.run(
        `INSERT INTO assistant_requests (id, workspace_id, idempotency_key, source, input_text, parser, proposal_json, status, result_json, created_at, confirmed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?, ?)`,
        [requestId, ws.id, input.idempotencyKey, input.source, params[0]!, params[1]!, params[2]!, params[3]!, now, now],
      );
    }
    await logActivity(tx, {
      workspaceId: ws.id, entityType: 'assistant', entityId: requestId, kind: 'assistant.confirmed',
      summary: `Capture saved ${created.length} ${created.length === 1 ? 'record' : 'records'}`,
    });
  });
  emitChange('customers', 'tasks', 'documents', 'document_items', 'customer_notes', 'assistant_requests', 'activity_events');
  return { requestId, created, replayed: false };
}

/** Records a cancelled capture (only when history is enabled). Writes nothing else. */
export async function recordCancelled(db: Db, ws: Workspace, input: Omit<ConfirmInput, 'today'>): Promise<void> {
  if (!input.storeInput) return;
  await db.run(
    `INSERT OR IGNORE INTO assistant_requests (id, workspace_id, idempotency_key, source, input_text, parser, proposal_json, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'cancelled', ?)`,
    [newId(), ws.id, input.idempotencyKey, input.source, input.inputText.slice(0, 2000), PARSER_ID, JSON.stringify(input.proposal), nowIso()],
  );
  emitChange('assistant_requests');
}

export interface AssistantHistoryItem {
  id: string;
  source: 'text' | 'voice';
  input_text: string;
  status: 'proposed' | 'confirmed' | 'cancelled';
  result_json: string | null;
  created_at: string;
}

export async function listAssistantHistory(db: Db, workspaceId: string, limit = 100): Promise<AssistantHistoryItem[]> {
  return db.all<AssistantHistoryItem>(
    'SELECT id, source, input_text, status, result_json, created_at FROM assistant_requests WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?',
    [workspaceId, limit],
  );
}

export async function clearAssistantHistory(db: Db, workspaceId: string): Promise<void> {
  await db.run('DELETE FROM assistant_requests WHERE workspace_id = ?', [workspaceId]);
  emitChange('assistant_requests');
}

/**
 * Undoes a just-confirmed capture where it is safe: removes the created tasks, notes and
 * still-draft documents, and created customers that have nothing else attached. Issued
 * documents are never deleted. Returns notification ids to cancel and anything kept.
 */
export async function undoCapture(db: Db, ws: Workspace, requestId: string, created: CreatedRecord[]): Promise<{ notificationIds: string[]; kept: string[] }> {
  const notificationIds: string[] = [];
  const kept: string[] = [];
  await db.transaction(async (tx) => {
    for (const r of created.filter((c) => c.type === 'task')) {
      const t = await tx.get<{ notification_id: string | null }>('SELECT notification_id FROM tasks WHERE id = ? AND workspace_id = ?', [r.id, ws.id]);
      if (t?.notification_id) notificationIds.push(t.notification_id);
      await tx.run('DELETE FROM tasks WHERE id = ? AND workspace_id = ?', [r.id, ws.id]);
    }
    for (const r of created.filter((c) => c.type === 'note')) {
      await tx.run('DELETE FROM customer_notes WHERE id = ? AND workspace_id = ?', [r.id, ws.id]);
    }
    for (const r of created.filter((c) => c.type === 'quote' || c.type === 'invoice')) {
      const d = await tx.get<{ status: string }>('SELECT status FROM documents WHERE id = ? AND workspace_id = ?', [r.id, ws.id]);
      if (!d) continue;
      if (d.status !== 'draft') {
        kept.push(r.label);
        continue;
      }
      await tx.run('UPDATE tasks SET document_id = NULL WHERE document_id = ?', [r.id]);
      await tx.run('DELETE FROM documents WHERE id = ?', [r.id]);
    }
    for (const r of created.filter((c) => c.type === 'customer')) {
      const deps = await tx.get<{ n: number }>(
        `SELECT (SELECT COUNT(*) FROM documents WHERE customer_id = ?) + (SELECT COUNT(*) FROM tasks WHERE customer_id = ?) + (SELECT COUNT(*) FROM customer_notes WHERE customer_id = ?) AS n`,
        [r.id, r.id, r.id],
      );
      if ((deps?.n ?? 0) > 0) {
        kept.push(r.label);
        continue;
      }
      await tx.run('DELETE FROM customers WHERE id = ? AND workspace_id = ?', [r.id, ws.id]);
    }
    await tx.run("UPDATE assistant_requests SET status = 'cancelled' WHERE id = ? AND workspace_id = ?", [requestId, ws.id]);
    await logActivity(tx, { workspaceId: ws.id, entityType: 'assistant', entityId: requestId, kind: 'assistant.undone', summary: 'Capture undone' });
  });
  emitChange('customers', 'tasks', 'documents', 'document_items', 'customer_notes', 'assistant_requests', 'activity_events');
  return { notificationIds, kept };
}
