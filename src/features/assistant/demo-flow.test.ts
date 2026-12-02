/**
 * First working demo from the premium build guide (§1), with a fixed clock of
 * Wednesday 2 Dec 2026 in America/New_York, run against the real SQLite schema.
 */
import { createCustomer, listCustomers } from '@/features/customers/repo';
import { renderDocumentHtml } from '@/features/documents/pdf-html';
import { businessSnapshot, convertQuoteToInvoice, deriveState, getDocument, issueDocument, markAccepted, receivablesByCurrency, recordPayment } from '@/features/documents/repo';
import { listTasks } from '@/features/tasks/repo';
import { formatInstant } from '@/lib/dates';
import { createTestDb } from '@/test/node-db';
import { makeWorkspace } from '@/test/fixtures';

import { confirmProposal } from './confirm';
import { parseInstruction } from './parser';
import { resolveProposal } from './resolve';

const NOW = new Date('2026-12-02T15:00:00Z'); // Wed 2 Dec 2026, 10:00 Eastern
const TODAY = '2026-12-02';
const SENTENCE = 'Quote Sarah Malik USD 750 for brand identity design and remind me Friday at 10 AM to follow up';

async function setup() {
  const db = await createTestDb();
  const ws = await makeWorkspace(db, { name: 'Fieldwork Studio', currency: 'USD', timezone: 'America/New_York' });
  return { db, ws, ctx: { currency: 'USD', timezone: ws.timezone, now: NOW } };
}

describe('first working demo (fixed clock: Wed 2 Dec 2026, New York)', () => {
  it('unknown name: proposes the customer as a third, visible action', async () => {
    const { db, ws, ctx } = await setup();
    const { proposal } = await resolveProposal(db, ws.id, parseInstruction(SENTENCE, ctx));
    expect(proposal.actions.map((a) => a.type)).toEqual(['create_customer', 'create_quote_draft', 'create_task']);
    const task = proposal.actions[2]!;
    expect(task).toMatchObject({ type: 'create_task', title: 'Follow up on quote for Sarah Malik', document_ref: 'd1' });
    if (task.type !== 'create_task') throw new Error();
    // Friday 4 Dec 2026 at 10:00 AM Eastern.
    expect(formatInstant(task.due_at!, 'America/New_York', 'en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }))
      .toBe('Fri, Dec 4, 2026, 10:00 AM');
  });

  it('known customer: exactly two records, then issue → accept → invoice → 250 paid → 500 due → settled', async () => {
    const { db, ws, ctx } = await setup();
    const sarah = await createCustomer(db, ws.id, { name: 'Sarah Malik', company: 'Acme Studio' });
    const { proposal } = await resolveProposal(db, ws.id, parseInstruction(SENTENCE, ctx));
    expect(proposal.actions.map((a) => a.type)).toEqual(['create_quote_draft', 'create_task']);
    const r = await confirmProposal(db, ws, { idempotencyKey: 'demo', inputText: SENTENCE, source: 'text', proposal, storeInput: true, today: TODAY });
    expect(r.created.map((c) => c.type)).toEqual(['quote', 'task']);

    // Retry of the same confirmation writes nothing new.
    const again = await confirmProposal(db, ws, { idempotencyKey: 'demo', inputText: SENTENCE, source: 'text', proposal, storeInput: true, today: TODAY });
    expect(again.replayed).toBe(true);
    expect(await listCustomers(db, ws.id)).toHaveLength(1);

    const quoteId = r.created[0]!.id;
    expect(await issueDocument(db, ws, quoteId)).toBe('Q-0001');
    const quote = (await getDocument(db, quoteId))!;
    expect(quote).toMatchObject({ customer_id: sarah.id, total_minor: 75000, currency: 'USD', due_date: '2027-01-01' });
    const html = renderDocumentHtml({ doc: quote, business: businessSnapshot(ws), customer: null, locale: 'en-US', today: TODAY });
    expect(html).toContain('Sarah Malik');
    expect(html).toContain('$750.00');

    // Quote and task appear on Sarah's page.
    const tasks = await listTasks(db, ws.id, 'open', { now: NOW.toISOString(), customerId: sarah.id });
    expect(tasks.map((t) => [t.title, t.document_id])).toEqual([['Follow up on quote for Sarah Malik', quoteId]]);

    await markAccepted(db, ws.id, quoteId);
    const invoiceId = await convertQuoteToInvoice(db, ws, quoteId, { today: TODAY });
    await issueDocument(db, ws, invoiceId);
    await recordPayment(db, ws.id, invoiceId, { amount_minor: 25000, paid_on: '2026-12-07', method: 'Bank transfer' });
    let inv = (await getDocument(db, invoiceId))!;
    expect(deriveState(inv, '2026-12-07')).toMatchObject({ balance: 50000, displayStatus: 'partially_paid' });
    expect(await receivablesByCurrency(db, ws.id, '2026-12-07')).toEqual([expect.objectContaining({ currency: 'USD', outstanding: 50000 })]);

    await recordPayment(db, ws.id, invoiceId, { amount_minor: 50000, paid_on: '2026-12-10' });
    inv = (await getDocument(db, invoiceId))!;
    expect(deriveState(inv, '2026-12-10')).toMatchObject({ balance: 0, displayStatus: 'paid' });
    expect(await receivablesByCurrency(db, ws.id, '2026-12-10')).toEqual([]);
  });

  it('two customers named Sarah: asks which one', async () => {
    const { db, ws, ctx } = await setup();
    await createCustomer(db, ws.id, { name: 'Sarah Malik', company: 'Acme Studio' });
    await createCustomer(db, ws.id, { name: 'Sarah Chen', company: 'Bloom' });
    const { proposal, candidates } = await resolveProposal(db, ws.id, parseInstruction('Quote Sarah $750 for branding and remind me Friday at 10 AM to follow up', ctx));
    expect(proposal.missing_fields).toContain('customer');
    expect(candidates.Sarah?.map((c) => c.company).sort()).toEqual(['Acme Studio', 'Bloom']);
  });
});
