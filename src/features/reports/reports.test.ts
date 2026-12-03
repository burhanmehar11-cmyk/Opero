import { createCustomer, deleteCustomer } from '@/features/customers/repo';
import { createDraft, issueDocument, recordPayment, reversePayment } from '@/features/documents/repo';
import { createExpense, deleteExpense, listExpenses, updateExpense } from '@/features/expenses/repo';
import { makeWorkspace } from '@/test/fixtures';
import { createTestDb } from '@/test/node-db';

import { csvCell, expensesCsv, invoicesCsv, paymentsCsv, toCsv } from './csv';
import { expensesByCategory, periodRange, profitByCustomer, summarize } from './repo';

async function setup() {
  const db = await createTestDb();
  const ws = await makeWorkspace(db);
  const sarah = await createCustomer(db, ws.id, { name: 'Sarah Malik' });
  const acme = await createCustomer(db, ws.id, { name: '=Acme, "Ltd"' });
  const inv = async (customerId: string, price: number, tax: number, date: string, currency = 'USD') => {
    const id = await createDraft(db, ws, { type: 'invoice', customerId, currency, items: [{ description: 'Work', quantity_milli: 1000, unit_price_minor: price, tax_rate_bp: tax }], issueDate: date }, { today: date });
    await issueDocument(db, ws, id);
    return id;
  };
  return { db, ws, sarah, acme, inv };
}

describe('periodRange', () => {
  it('gives calendar boundaries', () => {
    expect(periodRange('this_month', '2026-02-14')).toMatchObject({ from: '2026-02-01', to: '2026-02-28' });
    expect(periodRange('last_month', '2026-01-10')).toMatchObject({ from: '2025-12-01', to: '2025-12-31' });
    expect(periodRange('this_quarter', '2026-11-30')).toMatchObject({ from: '2026-10-01', to: '2026-12-31' });
    expect(periodRange('last_year', '2026-06-01')).toMatchObject({ from: '2025-01-01', to: '2025-12-31' });
  });
});

describe('reports', () => {
  it('summarises invoiced, received, expenses and profit per currency without mixing currencies', async () => {
    const { db, ws, sarah, acme, inv } = await setup();
    const a = await inv(sarah.id, 100_000, 2000, '2026-12-01'); // 1,000 + 200 tax
    await inv(acme.id, 50_000, 0, '2026-12-03', 'EUR');
    await inv(sarah.id, 10_000, 0, '2026-11-20'); // outside period
    const p = await recordPayment(db, ws.id, a, { amount_minor: 60_000, paid_on: '2026-12-02' });
    await recordPayment(db, ws.id, a, { amount_minor: 20_000, paid_on: '2026-12-05' });
    await reversePayment(db, ws.id, p, 'Bounced');
    await createExpense(db, ws.id, { spent_on: '2026-12-04', amount_minor: 12_000, tax_minor: 2_000, currency: 'USD', category: 'Software & subscriptions', customer_id: sarah.id });
    await createExpense(db, ws.id, { spent_on: '2026-12-06', amount_minor: 3_000, currency: 'EUR', category: 'Travel & mileage' });

    const s = await summarize(db, ws.id, '2026-12-01', '2026-12-31');
    expect(s).toEqual([
      { currency: 'USD', invoiced: 120_000, invoiceCount: 1, taxInvoiced: 20_000, received: 20_000, expenses: 12_000, taxOnExpenses: 2_000, profit: 8_000 },
      { currency: 'EUR', invoiced: 50_000, invoiceCount: 1, taxInvoiced: 0, received: 0, expenses: 3_000, taxOnExpenses: 0, profit: -3_000 },
    ]);
    expect(await profitByCustomer(db, ws.id, '2026-12-01', '2026-12-31')).toEqual([
      { customer_id: sarah.id, name: 'Sarah Malik', currency: 'USD', received: 20_000, expenses: 12_000, profit: 8_000 },
    ]);
    expect(await expensesByCategory(db, ws.id, '2026-12-01', '2026-12-31')).toEqual([
      { category: 'Software & subscriptions', currency: 'USD', total: 12_000 },
      { category: 'Travel & mileage', currency: 'EUR', total: 3_000 },
    ]);
  });

  it('exports CSV with escaping, formula protection and signed reversals', async () => {
    const { db, ws, acme, inv } = await setup();
    const a = await inv(acme.id, 75_050, 0, '2026-12-01');
    const p = await recordPayment(db, ws.id, a, { amount_minor: 75_050, paid_on: '2026-12-02', method: 'Bank transfer' });
    await reversePayment(db, ws.id, p, 'Entered twice');
    await createExpense(db, ws.id, { spent_on: '2026-12-03', amount_minor: 999, currency: 'USD', category: 'Meals', vendor: 'Café, "Nord"', notes: 'Line 1\nLine 2' });

    const invoices = await invoicesCsv(db, ws.id, '2026-12-01', '2026-12-31');
    expect(invoices.split('\r\n')[1]).toBe(`INV-0001,issued,2026-12-01,2026-12-15,"'=Acme, ""Ltd""",USD,750.50,0.00,0.00,750.50,0.00,750.50`);
    const payments = await paymentsCsv(db, ws.id, '2026-12-01', '2026-12-31');
    expect(payments).toContain('Payment,INV-0001');
    expect(payments).toContain('Reversal,INV-0001,"\'=Acme, ""Ltd""",USD,-750.50,,,Entered twice');
    const expenses = await expensesCsv(db, ws.id, '2026-12-01', '2026-12-31');
    expect(expenses).toContain('2026-12-03,Meals,"Café, ""Nord""",,,USD,9.99,0.00,"Line 1\nLine 2"');
  });

  it('protects text cells but not numbers', () => {
    expect(csvCell('-5')).toBe("'-5");
    expect(csvCell('-5.00', 'raw')).toBe('-5.00');
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(toCsv(['a'], [[null]])).toBe('a\r\n\r\n');
  });
});

describe('expenses', () => {
  it('validates, updates, deletes and keeps expenses when a customer is deleted', async () => {
    const { db, ws, sarah } = await setup();
    await expect(createExpense(db, ws.id, { spent_on: '2026-12-01', amount_minor: 1000, tax_minor: 2000, currency: 'USD', category: 'Meals' })).rejects.toThrow('more than the amount');
    await expect(createExpense(db, ws.id, { spent_on: '2026-12-01', amount_minor: 0, currency: 'USD', category: 'Meals' })).rejects.toThrow('greater than zero');
    const id = await createExpense(db, ws.id, { spent_on: '2026-12-01', amount_minor: 1000, currency: 'USD', category: 'Meals', customer_id: sarah.id }, { id: 'fixed-id' });
    expect(await createExpense(db, ws.id, { spent_on: '2026-12-01', amount_minor: 1000, currency: 'USD', category: 'Meals' }, { id: 'fixed-id' })).toBe(id);
    expect(await listExpenses(db, ws.id)).toHaveLength(1);
    await updateExpense(db, ws.id, id, { spent_on: '2026-12-02', amount_minor: 2500, currency: 'USD', category: 'Training', customer_id: sarah.id });
    await deleteCustomer(db, ws.id, sarah.id);
    const [e] = await listExpenses(db, ws.id);
    expect(e).toMatchObject({ amount_minor: 2500, category: 'Training', customer_id: null });
    await deleteExpense(db, ws.id, id);
    expect(await listExpenses(db, ws.id)).toHaveLength(0);
  });
});
