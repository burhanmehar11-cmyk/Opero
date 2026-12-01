import { listCustomers, createCustomer } from '@/features/customers/repo';
import { getDocument, listDocuments } from '@/features/documents/repo';
import { listTasks } from '@/features/tasks/repo';
import { createTestDb } from '@/test/node-db';
import { makeWorkspace, TODAY } from '@/test/fixtures';

import { confirmProposal, listAssistantHistory, undoCapture } from './confirm';
import { parseInstruction } from './parser';
import { parseWithProviders, type AssistantProvider } from './provider';
import { chooseCandidate, resolveProposal } from './resolve';

const NOW = new Date('2026-12-01T15:00:00Z');

async function setup() {
  const db = await createTestDb();
  const ws = await makeWorkspace(db);
  const ctx = { currency: ws.currency, timezone: ws.timezone, now: NOW };
  return { db, ws, ctx };
}

describe('resolve + confirm', () => {
  it('creates customer, quote and linked task atomically from one instruction', async () => {
    const { db, ws, ctx } = await setup();
    const { proposal } = await resolveProposal(db, ws.id, parseInstruction('Create a quote for John for website design, $500, and remind me Friday at 10', ctx));
    expect(proposal.actions.map((a) => a.type)).toEqual(['create_customer', 'create_quote_draft', 'create_task']);
    const r = await confirmProposal(db, ws, { idempotencyKey: 'k1', inputText: 'x', source: 'text', proposal, storeInput: true, today: TODAY });
    expect(r.created.map((c) => c.type)).toEqual(['customer', 'quote', 'task']);
    const [john] = await listCustomers(db, ws.id);
    expect(john).toMatchObject({ name: 'John', email: null });
    const quote = (await getDocument(db, r.created[1]!.id))!;
    expect(quote).toMatchObject({ status: 'draft', customer_id: john!.id, total_minor: 50000 });
    const [task] = await listTasks(db, ws.id, 'all', { now: NOW.toISOString() });
    expect(task).toMatchObject({ customer_id: john!.id, document_id: quote.id, reminder_at: '2026-12-04T15:00:00.000Z' });
  });

  it('retrying with the same key does not duplicate records', async () => {
    const { db, ws, ctx } = await setup();
    const { proposal } = await resolveProposal(db, ws.id, parseInstruction('Quote Sarah $750 for branding', ctx));
    const input = { idempotencyKey: 'same', inputText: 'x', source: 'text' as const, proposal, storeInput: true, today: TODAY };
    const first = await confirmProposal(db, ws, input);
    const second = await confirmProposal(db, ws, input);
    expect(second.replayed).toBe(true);
    expect(second.created).toEqual(first.created);
    expect(await listCustomers(db, ws.id)).toHaveLength(1);
    expect(await listDocuments(db, ws.id, { today: TODAY })).toHaveLength(1);
  });

  it('links to an existing customer and asks when names are ambiguous', async () => {
    const { db, ws, ctx } = await setup();
    const sarah = await createCustomer(db, ws.id, { name: 'Sarah Lee' });
    const one = await resolveProposal(db, ws.id, parseInstruction('Remind me to call Sarah tomorrow at 9', ctx));
    expect(one.proposal.actions).toHaveLength(1);
    expect(one.proposal.actions[0]).toMatchObject({ customer: { kind: 'existing', id: sarah.id } });

    const other = await createCustomer(db, ws.id, { name: 'Sarah Khan' });
    const amb = await resolveProposal(db, ws.id, parseInstruction('Remind me to call Sarah tomorrow at 9', ctx));
    expect(amb.proposal.missing_fields).toContain('customer');
    expect(amb.proposal.clarification_question).toMatch(/2 customers/);
    expect(amb.candidates.Sarah?.map((c) => c.id).sort()).toEqual([sarah.id, other.id].sort());
    await expect(confirmProposal(db, ws, { idempotencyKey: 'a', inputText: '', source: 'text', proposal: amb.proposal, storeInput: false, today: TODAY })).rejects.toThrow(/Choose which/);
    const picked = chooseCandidate(amb.proposal, 'Sarah', amb.candidates.Sarah!.find((c) => c.id === other.id)!);
    const r = await confirmProposal(db, ws, { idempotencyKey: 'b', inputText: '', source: 'text', proposal: picked, storeInput: false, today: TODAY });
    const task = (await listTasks(db, ws.id, 'all', { now: NOW.toISOString() }))[0]!;
    expect(task.customer_id).toBe(other.id);
    expect(r.created).toHaveLength(1);
  });

  it('writes nothing when any action fails (atomic)', async () => {
    const { db, ws, ctx } = await setup();
    const { proposal } = await resolveProposal(db, ws.id, parseInstruction('Quote Sarah $750 for branding', ctx));
    // User unticked the new customer but kept the quote referencing it.
    const broken = { ...proposal, actions: proposal.actions.filter((a) => a.type !== 'create_customer') };
    await expect(confirmProposal(db, ws, { idempotencyKey: 'x', inputText: '', source: 'text', proposal: broken, storeInput: false, today: TODAY })).rejects.toThrow(/isn't being created/);
    expect(await listDocuments(db, ws.id, { today: TODAY })).toHaveLength(0);
    expect(await listAssistantHistory(db, ws.id)).toHaveLength(0);
  });

  it('rejects tampered proposals with unknown actions', async () => {
    const { db, ws } = await setup();
    const bad = { version: 1, intent: 'x', actions: [{ type: 'mark_paid', id: 'x' }], missing_fields: [], clarification_question: null, assumptions: [], source_record_ids: [] };
    await expect(confirmProposal(db, ws, { idempotencyKey: 't', inputText: '', source: 'text', proposal: bad as any, storeInput: false, today: TODAY })).rejects.toThrow(/invalid/);
  });

  it('respects the history privacy setting', async () => {
    const { db, ws, ctx } = await setup();
    const { proposal } = await resolveProposal(db, ws.id, parseInstruction('Add Sarah from Acme', ctx));
    await confirmProposal(db, ws, { idempotencyKey: 'p', inputText: 'Add Sarah from Acme', source: 'voice', proposal, storeInput: false, today: TODAY });
    const [h] = await listAssistantHistory(db, ws.id);
    expect(h?.input_text).toBe('');
  });
});

describe('provider fallback', () => {
  const ctx = { currency: 'USD', timezone: 'UTC', now: NOW };
  it('falls back to the offline parser on timeout', async () => {
    const slow: AssistantProvider = { id: 'remote', parse: () => new Promise(() => {}) };
    const r = await parseWithProviders('Quote Sarah $750 for branding', ctx, slow, 20);
    expect(r.providerId).toBe('opero-rules@1');
    expect(r.fallbackReason).toMatch(/too long/);
    expect(r.proposal.actions[0]?.type).toBe('create_quote_draft');
  });
  it('falls back when the provider returns malformed output', async () => {
    const bad: AssistantProvider = { id: 'remote', parse: async () => '{"version":1,"actions":[{"type":"delete_everything"}]' };
    const r = await parseWithProviders('Who owes me money', ctx, bad);
    expect(r.fallbackReason).toMatch(/invalid/);
    expect(r.proposal.actions[0]?.type).toBe('search_records');
  });
  it('works with no provider at all (offline)', async () => {
    const r = await parseWithProviders('Add Sarah from Acme', ctx, null);
    expect(r.fallbackReason).toBeNull();
    expect(r.proposal.actions[0]?.type).toBe('create_customer');
  });
});

describe('undo', () => {
  it('removes everything a capture created', async () => {
    const db = await createTestDb();
    const ws = await makeWorkspace(db);
    const ctx = { currency: ws.currency, timezone: ws.timezone, now: NOW };
    const { proposal } = await resolveProposal(db, ws.id, parseInstruction('Create a quote for John for website design, $500, and remind me Friday at 10', ctx));
    const r = await confirmProposal(db, ws, { idempotencyKey: 'u', inputText: 'x', source: 'text', proposal, storeInput: true, today: TODAY });
    const out = await undoCapture(db, ws, r.requestId, r.created);
    expect(out.kept).toEqual([]);
    expect(await listCustomers(db, ws.id)).toHaveLength(0);
    expect(await listDocuments(db, ws.id, { today: TODAY })).toHaveLength(0);
    expect(await listTasks(db, ws.id, 'all', { now: NOW.toISOString() })).toHaveLength(0);
  });
});
