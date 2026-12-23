import { createCustomer } from '@/features/customers/repo';
import { createDraft, issueDocument, recordPayment } from '@/features/documents/repo';
import { makeWorkspace } from '@/test/fixtures';
import { createTestDb } from '@/test/node-db';

import { invoiceReport, itemKey, reportCurrencies, trend } from './dashboard';
import { periodRange } from './repo';

const TODAY = '2026-12-23';

async function setup() {
  const db = await createTestDb();
  const ws = await makeWorkspace(db);
  const sarah = await createCustomer(db, ws.id, { name: 'Sarah Malik' });
  const omar = await createCustomer(db, ws.id, { name: 'Omar Khan' });
  const inv = async (customerId: string, lines: [string, number][], date: string, due: string | null, currency = 'USD') => {
    const id = await createDraft(db, ws, { type: 'invoice', customerId, currency, items: lines.map(([description, p]) => ({ description, quantity_milli: 1000, unit_price_minor: p, tax_rate_bp: 0 })), issueDate: date }, { today: date });
    await db.run('UPDATE documents SET due_date = ? WHERE id = ?', [due, id]);
    await issueDocument(db, ws, id);
    return id;
  };
  return { db, ws, sarah, omar, inv };
}

describe('invoice dashboard', () => {
  it('splits the total into paid, unpaid and overdue and ranks clients and items', async () => {
    const { db, ws, sarah, omar, inv } = await setup();
    const a = await inv(sarah.id, [['Logo design', 40_000], ['Hosting', 10_000]], '2026-12-02', '2026-12-10'); // overdue, part paid
    const b = await inv(omar.id, [['logo  Design\nv2', 30_000]], '2026-12-05', '2026-12-31'); // unpaid
    const c = await inv(sarah.id, [['Hosting', 20_000]], '2026-12-06', null); // paid
    await inv(sarah.id, [['Hosting', 5_000]], '2026-12-06', null, 'EUR'); // other currency
    await inv(sarah.id, [['Old', 9_000]], '2026-11-06', null); // other period
    await recordPayment(db, ws.id, a, { amount_minor: 15_000, paid_on: '2026-12-11' });
    await recordPayment(db, ws.id, c, { amount_minor: 20_000, paid_on: '2026-12-07' });
    void b;

    const r = await invoiceReport(db, ws.id, { period: periodRange('this_month', TODAY), today: TODAY, currency: 'USD' });
    expect(r.total).toBe(100_000);
    expect(r.paid).toEqual({ amount: 35_000, count: 1 });
    expect(r.unpaid).toEqual({ amount: 30_000, count: 1 });
    expect(r.overdue).toEqual({ amount: 35_000, count: 1 });
    expect(r.paid.amount + r.unpaid.amount + r.overdue.amount).toBe(r.total);
    expect(r.clients.map((x) => [x.label, x.amount, x.count])).toEqual([['Sarah Malik', 70_000, 2], ['Omar Khan', 30_000, 1]]);
    expect(r.items.map((x) => [x.key, x.amount, x.count])).toEqual([['logo design', 70_000, 2], ['hosting', 30_000, 2]]);
    expect(r.trendStep).toBe('day');
    expect(r.trend).toHaveLength(23);
    expect(r.trend.find((x) => x.from === '2026-12-06')).toMatchObject({ amount: 20_000, count: 1 });

    const onlyOmar = await invoiceReport(db, ws.id, { period: periodRange('this_month', TODAY), today: TODAY, currency: 'USD', customerId: omar.id });
    expect(onlyOmar.total).toBe(30_000);
    const hosting = await invoiceReport(db, ws.id, { period: periodRange('this_month', TODAY), today: TODAY, currency: 'USD', item: itemKey('Hosting') });
    expect(hosting.count).toBe(2);
    expect(hosting.items.map((x) => x.key)).toEqual(['hosting']);
    expect(await reportCurrencies(db, ws.id)).toEqual(['USD', 'EUR']);
  });

  it('chooses day, week or month steps', () => {
    expect(trend([], periodRange('this_quarter', TODAY), TODAY).trendStep).toBe('week');
    expect(trend([], periodRange('last_year', TODAY), TODAY)).toMatchObject({ trendStep: 'month' });
    expect(trend([], periodRange('last_year', TODAY), TODAY).trend).toHaveLength(12);
    expect(periodRange('last_quarter', '2026-02-10')).toMatchObject({ from: '2025-10-01', to: '2025-12-31' });
    expect(periodRange('last_7', TODAY)).toMatchObject({ from: '2026-12-17', to: TODAY });
  });
});
