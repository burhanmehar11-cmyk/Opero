import { createCustomer } from '@/features/customers/repo';
import { createDraft, getDocument, issueDocument, listDocuments, voidDocument } from '@/features/documents/repo';
import { makeWorkspace } from '@/test/fixtures';
import { createTestDb } from '@/test/node-db';

import { createRecurring, listRecurring, occurrence, runDueRecurring, setRecurringStatus } from './repo';

async function setup() {
  const db = await createTestDb();
  const ws = await makeWorkspace(db, { payment_terms_days: 7 });
  const c = await createCustomer(db, ws.id, { name: 'Fieldwork Studio' });
  const inv = await createDraft(db, ws, { type: 'invoice', customerId: c.id, title: 'Monthly retainer', items: [{ description: 'Retainer', quantity_milli: 1000, unit_price_minor: 120_000 }], issueDate: '2026-11-30' }, { today: '2026-11-30' });
  await issueDocument(db, ws, inv);
  return { db, ws, inv };
}

const drafts = async (db: Awaited<ReturnType<typeof setup>>['db'], wsId: string) =>
  (await listDocuments(db, wsId, { filter: 'draft', today: '2026-12-01' })).map((d) => [d.issue_date, d.due_date, d.total_minor]).sort();

describe('occurrence', () => {
  it('counts from the start date so month ends stay put', () => {
    expect([0, 1, 2, 3].map((k) => occurrence('2026-01-31', 'monthly', k))).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
    expect(occurrence('2026-12-01', 'weekly', 2)).toBe('2026-12-15');
    expect(occurrence('2026-11-30', 'quarterly', 1)).toBe('2027-02-28');
    expect(occurrence('2028-02-29', 'yearly', 1)).toBe('2029-02-28');
  });
});

describe('recurring invoices', () => {
  it('creates one draft per due date, copying the template, and is safe to run twice', async () => {
    const { db, ws, inv } = await setup();
    await createRecurring(db, ws.id, inv, { frequency: 'monthly', startOn: '2026-12-31' }, '2026-12-01');
    expect(await runDueRecurring(db, ws, '2026-12-30')).toEqual([]);

    const first = await runDueRecurring(db, ws, '2026-12-31');
    expect(first).toHaveLength(1);
    expect(await runDueRecurring(db, ws, '2026-12-31')).toEqual([]);
    const d = (await getDocument(db, first[0]!))!;
    expect(d).toMatchObject({ status: 'draft', type: 'invoice', title: 'Monthly retainer', issue_date: '2026-12-31', due_date: '2027-01-07', total_minor: 120_000, recurring_run_on: '2026-12-31' });
    expect(d.items.map((i) => i.description)).toEqual(['Retainer']);

    // Opening the app after two missed months catches up, one draft per month.
    const later = await runDueRecurring(db, ws, '2027-03-01');
    expect(later).toHaveLength(2);
    expect(await drafts(db, ws.id)).toEqual([
      ['2026-12-31', '2027-01-07', 120_000],
      ['2027-01-31', '2027-02-07', 120_000],
      ['2027-02-28', '2027-03-07', 120_000],
    ]);
    expect((await listRecurring(db, ws.id))[0]).toMatchObject({ run_count: 3, next_run_on: '2027-03-31', status: 'active', template_number: 'INV-0001' });
  });

  it('stops at the end date and refuses a second schedule for the same invoice', async () => {
    const { db, ws, inv } = await setup();
    await createRecurring(db, ws.id, inv, { frequency: 'weekly', startOn: '2026-12-01', endOn: '2026-12-10' }, '2026-12-01');
    await expect(createRecurring(db, ws.id, inv, { frequency: 'monthly', startOn: '2026-12-05' }, '2026-12-01')).rejects.toThrow('already repeats');
    expect(await runDueRecurring(db, ws, '2027-01-31')).toHaveLength(2); // 1 Dec, 8 Dec
    expect((await listRecurring(db, ws.id))[0]).toMatchObject({ status: 'ended', next_run_on: null });
  });

  it('resumes without creating a backlog and ends when the template is voided', async () => {
    const { db, ws, inv } = await setup();
    const id = await createRecurring(db, ws.id, inv, { frequency: 'weekly', startOn: '2026-12-01' }, '2026-12-01');
    await setRecurringStatus(db, ws.id, id, 'paused', '2026-12-01');
    expect(await runDueRecurring(db, ws, '2026-12-20')).toEqual([]);
    await setRecurringStatus(db, ws.id, id, 'active', '2026-12-20');
    expect((await listRecurring(db, ws.id))[0]!.next_run_on).toBe('2026-12-22');
    await voidDocument(db, ws.id, inv, null);
    expect(await runDueRecurring(db, ws, '2026-12-22')).toEqual([]);
    expect((await listRecurring(db, ws.id))[0]!.status).toBe('ended');
  });

  it('only repeats issued invoices and never starts in the past', async () => {
    const { db, ws, inv } = await setup();
    const draft = await createDraft(db, ws, { type: 'invoice' }, { today: '2026-12-01' });
    await expect(createRecurring(db, ws.id, draft, { frequency: 'monthly', startOn: '2026-12-05' }, '2026-12-01')).rejects.toThrow('Only issued invoices');
    await expect(createRecurring(db, ws.id, inv, { frequency: 'monthly', startOn: '2026-11-01' }, '2026-12-01')).rejects.toThrow('in the past');
  });
});
