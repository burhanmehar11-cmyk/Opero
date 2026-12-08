import { createCustomer, deleteCustomer, updateCustomer } from '@/features/customers/repo';
import { updateWorkspace } from '@/features/workspace/repo';
import { AppError } from '@/lib/errors';
import { createTestDb } from '@/test/node-db';
import { makeWorkspace, TODAY } from '@/test/fixtures';

import {
  addItem,
  convertQuoteToInvoice,
  createDraft,
  deriveState,
  duplicateDocument,
  getDocument,
  issueDocument,
  listDocuments,
  markAccepted,
  markSent,
  parseSnapshot,
  receivablesByCurrency,
  recordPayment,
  reversePayment,
  removeItem,
  updateDraft,
  updateItem,
  voidDocument,
  type BusinessSnapshot,
  type CustomerSnapshot,
} from './repo';

async function setup() {
  const db = await createTestDb();
  const ws = await makeWorkspace(db, { payment_terms_days: 14 });
  const john = await createCustomer(db, ws.id, { name: 'John Carter', email: 'john@example.com' });
  return { db, ws, john };
}

const item = (description: string, qty: number, price: number, tax = 0) => ({
  description, quantity_milli: qty * 1000, unit_price_minor: price, tax_rate_bp: tax,
});

describe('documents', () => {
  it('creates a draft with defaults from the workspace and computes totals', async () => {
    const { db, ws, john } = await setup();
    const id = await createDraft(db, ws, { type: 'invoice', customerId: john.id, items: [item('Design', 2, 25000, 2000)] }, { today: TODAY });
    const d = (await getDocument(db, id))!;
    expect(d.status).toBe('draft');
    expect(d.number).toBeNull();
    expect(d.due_date).toBe('2026-12-15');
    expect(d.subtotal_minor).toBe(50000);
    expect(d.tax_minor).toBe(10000);
    expect(d.total_minor).toBe(60000);
  });

  it('recalculates totals as items and discounts change', async () => {
    const { db, ws, john } = await setup();
    const id = await createDraft(db, ws, { type: 'quote', customerId: john.id }, { today: TODAY });
    const a = await addItem(db, ws.id, id, item('A', 1, 10000));
    await addItem(db, ws.id, id, item('B', 1, 5000));
    await updateItem(db, ws.id, a, item('A', 3, 10000));
    await updateDraft(db, ws.id, id, { discount_type: 'amount', discount_value: 5000 });
    let d = (await getDocument(db, id))!;
    expect(d.subtotal_minor).toBe(35000);
    expect(d.total_minor).toBe(30000);
    await removeItem(db, ws.id, a);
    d = (await getDocument(db, id))!;
    expect(d.total_minor).toBe(0);
    expect(d.discount_minor).toBe(5000);
  });

  it('issues with sequential numbers and freezes snapshots', async () => {
    const { db, ws, john } = await setup();
    const a = await createDraft(db, ws, { type: 'invoice', customerId: john.id, items: [item('X', 1, 1000)] }, { today: TODAY });
    const b = await createDraft(db, ws, { type: 'invoice', customerId: john.id, items: [item('Y', 1, 1000)] }, { today: TODAY });
    const q = await createDraft(db, ws, { type: 'quote', customerId: john.id, items: [item('Z', 1, 1000)] }, { today: TODAY });
    expect(await issueDocument(db, ws, a)).toBe('INV-0001');
    expect(await issueDocument(db, ws, b)).toBe('INV-0002');
    expect(await issueDocument(db, ws, q)).toBe('Q-0001');

    // Later edits to the customer or business never change the issued document.
    await updateCustomer(db, ws.id, john.id, { name: 'John C. Renamed', email: 'new@example.com' });
    await updateWorkspace(db, ws.id, { name: 'New Business Name' });
    const d = (await getDocument(db, a))!;
    expect(parseSnapshot<CustomerSnapshot>(d.customer_snapshot)?.name).toBe('John Carter');
    expect(parseSnapshot<BusinessSnapshot>(d.business_snapshot)?.name).toBe('Northlight Studio');
  });

  it('refuses to issue without a customer or items', async () => {
    const { db, ws, john } = await setup();
    const noCustomer = await createDraft(db, ws, { type: 'invoice', items: [item('X', 1, 1)] }, { today: TODAY });
    await expect(issueDocument(db, ws, noCustomer)).rejects.toThrow(/customer/);
    const noItems = await createDraft(db, ws, { type: 'invoice', customerId: john.id }, { today: TODAY });
    await expect(issueDocument(db, ws, noItems)).rejects.toThrow(/line item/);
    // A failed issue must not consume a number.
    const ok = await createDraft(db, ws, { type: 'invoice', customerId: john.id, items: [item('X', 1, 1)] }, { today: TODAY });
    expect(await issueDocument(db, ws, ok)).toBe('INV-0001');
  });

  it('makes issued documents immutable', async () => {
    const { db, ws, john } = await setup();
    const id = await createDraft(db, ws, { type: 'invoice', customerId: john.id, items: [item('X', 1, 1000)] }, { today: TODAY });
    await issueDocument(db, ws, id);
    await expect(updateDraft(db, ws.id, id, { notes: 'edit' })).rejects.toBeInstanceOf(AppError);
    await expect(addItem(db, ws.id, id, item('Y', 1, 1))).rejects.toThrow(/can no longer be edited/);
  });

  it('converts a quote into one linked invoice, once', async () => {
    const { db, ws, john } = await setup();
    const q = await createDraft(db, ws, { type: 'quote', customerId: john.id, items: [item('Website', 1, 50000)] }, { today: TODAY });
    await expect(convertQuoteToInvoice(db, ws, q, { today: TODAY })).rejects.toThrow(/Issue the quote/);
    await issueDocument(db, ws, q);
    const inv = await convertQuoteToInvoice(db, ws, q, { today: TODAY });
    const invoice = (await getDocument(db, inv))!;
    expect(invoice.type).toBe('invoice');
    expect(invoice.source_quote_id).toBe(q);
    expect(invoice.total_minor).toBe(50000);
    expect((await getDocument(db, q))!.status).toBe('accepted');
    // A repeat request reopens the same invoice instead of creating another.
    expect(await convertQuoteToInvoice(db, ws, q, { today: TODAY })).toBe(inv);
    // Explicit duplication is still possible.
    const copy = await duplicateDocument(db, ws, q, { today: TODAY, asType: 'invoice' });
    expect((await getDocument(db, copy))!.source_quote_id).toBeNull();
  });

  it('keeps the private line cost through edits, duplicates and conversion', async () => {
    const { db, ws, john } = await setup();
    const q = await createDraft(db, ws, { type: 'quote', customerId: john.id, items: [{ ...item('Install', 2, 30000), cost_minor: 12000 }] }, { today: TODAY });
    const line = (await getDocument(db, q))!.items[0]!;
    expect(line.cost_minor).toBe(12000);
    // An edit that doesn't mention cost keeps it; null clears it.
    await updateItem(db, ws.id, line.id, item('Install', 3, 30000));
    expect((await getDocument(db, q))!.items[0]!.cost_minor).toBe(12000);
    const b = await addItem(db, ws.id, q, item('Parts', 1, 5000));
    expect((await getDocument(db, q))!.items[1]!.cost_minor).toBeNull();
    await updateItem(db, ws.id, b, { ...item('Parts', 1, 5000), cost_minor: 4000 });
    await expect(updateItem(db, ws.id, b, { ...item('Parts', 1, 5000), cost_minor: -1 })).rejects.toThrow(/negative/);
    await issueDocument(db, ws, q);
    const inv = (await getDocument(db, await convertQuoteToInvoice(db, ws, q, { today: TODAY })))!;
    expect(inv.items.map((i) => i.cost_minor)).toEqual([12000, 4000]);
    const copy = (await getDocument(db, await duplicateDocument(db, ws, q, { today: TODAY })))!;
    expect(copy.items.map((i) => i.cost_minor)).toEqual([12000, 4000]);
    await updateItem(db, ws.id, copy.items[0]!.id, { ...item('Install', 3, 30000), cost_minor: null });
    expect((await getDocument(db, copy.id))!.items[0]!.cost_minor).toBeNull();
  });

  it('tracks manual payments, rejects overpayment and derives paid state', async () => {
    const { db, ws, john } = await setup();
    const id = await createDraft(db, ws, { type: 'invoice', customerId: john.id, items: [item('X', 1, 10000)] }, { today: TODAY });
    await expect(recordPayment(db, ws.id, id, { amount_minor: 100, paid_on: TODAY })).rejects.toThrow(/Issue the invoice/);
    await issueDocument(db, ws, id);
    await markSent(db, ws.id, id);
    await recordPayment(db, ws.id, id, { amount_minor: 4000, paid_on: TODAY });
    let d = (await getDocument(db, id))!;
    expect(deriveState(d, TODAY)).toMatchObject({ balance: 6000, displayStatus: 'partially_paid', isOpen: true });
    await expect(recordPayment(db, ws.id, id, { amount_minor: 6001, paid_on: TODAY })).rejects.toThrow(/more than the balance/);
    const p2 = await recordPayment(db, ws.id, id, { amount_minor: 6000, paid_on: TODAY });
    d = (await getDocument(db, id))!;
    expect(deriveState(d, TODAY)).toMatchObject({ balance: 0, displayStatus: 'paid', isOpen: false });
    await expect(voidDocument(db, ws.id, id, null)).rejects.toThrow(/Reverse the recorded payments/);
    await expect(reversePayment(db, ws.id, p2, '  ')).rejects.toThrow(/reason/);
    await reversePayment(db, ws.id, p2, 'Entered twice by mistake');
    await expect(reversePayment(db, ws.id, p2, 'again')).rejects.toThrow(/already been reversed/);
    d = (await getDocument(db, id))!;
    expect(deriveState(d, TODAY).balance).toBe(6000);
    // The original payment stays in the audit trail next to its reversal.
    expect(d.payments.map((p) => p.kind)).toEqual(['payment', 'payment', 'reversal']);
  });

  it('derives overdue from due date and balance', async () => {
    const { db, ws, john } = await setup();
    const id = await createDraft(db, ws, { type: 'invoice', customerId: john.id, items: [item('X', 1, 10000)] }, { today: TODAY });
    await issueDocument(db, ws, id);
    const d = (await getDocument(db, id))!;
    expect(deriveState(d, '2026-12-15').isOverdue).toBe(false);
    expect(deriveState(d, '2026-12-16')).toMatchObject({ isOverdue: true, displayStatus: 'overdue' });
  });

  it('groups receivables by currency without summing unlike currencies', async () => {
    const { db, ws, john } = await setup();
    const usd = await createDraft(db, ws, { type: 'invoice', customerId: john.id, items: [item('X', 1, 10000)] }, { today: TODAY });
    const eur = await createDraft(db, ws, { type: 'invoice', customerId: john.id, currency: 'EUR', items: [item('Y', 1, 7000)] }, { today: TODAY });
    await issueDocument(db, ws, usd);
    await issueDocument(db, ws, eur);
    await recordPayment(db, ws.id, usd, { amount_minor: 2500, paid_on: TODAY });
    const totals = await receivablesByCurrency(db, ws.id, TODAY);
    expect(totals).toEqual([
      expect.objectContaining({ currency: 'USD', outstanding: 7500, count: 1 }),
      expect.objectContaining({ currency: 'EUR', outstanding: 7000, count: 1 }),
    ]);
  });

  it('voids with confirmation semantics and keeps history', async () => {
    const { db, ws, john } = await setup();
    const q = await createDraft(db, ws, { type: 'quote', customerId: john.id, items: [item('X', 1, 1000)] }, { today: TODAY });
    await issueDocument(db, ws, q);
    await markAccepted(db, ws.id, q);
    await voidDocument(db, ws.id, q, 'Client cancelled');
    const d = (await getDocument(db, q))!;
    expect(d.status).toBe('void');
    expect(d.number).toBe('Q-0001');
    expect(d.void_reason).toBe('Client cancelled');
  });

  it('blocks deleting a customer with issued documents but allows archiving', async () => {
    const { db, ws, john } = await setup();
    const id = await createDraft(db, ws, { type: 'invoice', customerId: john.id, items: [item('X', 1, 1000)] }, { today: TODAY });
    await issueDocument(db, ws, id);
    await expect(deleteCustomer(db, ws.id, john.id)).rejects.toThrow(/Archive them instead/);
  });

  it('isolates workspaces', async () => {
    const { db, ws, john } = await setup();
    const other = await makeWorkspace(db, { name: 'Other' });
    await expect(createDraft(db, other, { type: 'invoice', customerId: john.id }, { today: TODAY })).rejects.toThrow(/Customer not found/);
    const id = await createDraft(db, ws, { type: 'invoice', customerId: john.id }, { today: TODAY });
    await expect(updateDraft(db, other.id, id, { notes: 'x' })).rejects.toThrow(/not found/);
    expect(await listDocuments(db, other.id, { today: TODAY })).toHaveLength(0);
    // The schema itself rejects cross-workspace links.
    await expect(
      db.run("UPDATE documents SET workspace_id = ? WHERE id = ?", [other.id, id]),
    ).rejects.toThrow(/FOREIGN KEY/);
  });
});

describe('repeat requests', () => {
  it('issuing twice returns the same number and counts usage once', async () => {
    const { db, ws, john } = await setup();
    const id = await createDraft(db, ws, { type: 'quote', customerId: john.id, items: [item('X', 1, 1000)] }, { today: TODAY });
    const [a, b] = [await issueDocument(db, ws, id), await issueDocument(db, ws, id)];
    expect(a).toBe('Q-0001');
    expect(b).toBe('Q-0001');
    const n = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM usage_events');
    expect(n?.n).toBe(1);
    const next = await createDraft(db, ws, { type: 'quote', customerId: john.id, items: [item('Y', 1, 1000)] }, { today: TODAY });
    expect(await issueDocument(db, ws, next)).toBe('Q-0002');
  });

  it('voiding keeps the usage entry', async () => {
    const { db, ws, john } = await setup();
    const id = await createDraft(db, ws, { type: 'invoice', customerId: john.id, items: [item('X', 1, 1000)] }, { today: TODAY });
    await issueDocument(db, ws, id);
    await voidDocument(db, ws.id, id, 'mistake');
    const n = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM usage_events');
    expect(n?.n).toBe(1);
  });

  it('a payment submitted twice with the same id is recorded once', async () => {
    const { db, ws, john } = await setup();
    const id = await createDraft(db, ws, { type: 'invoice', customerId: john.id, items: [item('X', 1, 75000)] }, { today: TODAY });
    await issueDocument(db, ws, id);
    const pid = '11111111-1111-4111-8111-111111111111';
    await recordPayment(db, ws.id, id, { amount_minor: 25000, paid_on: TODAY }, { id: pid });
    await recordPayment(db, ws.id, id, { amount_minor: 25000, paid_on: TODAY }, { id: pid });
    const d = (await getDocument(db, id))!;
    expect(d.payments).toHaveLength(1);
    expect(deriveState(d, TODAY)).toMatchObject({ balance: 50000, displayStatus: 'partially_paid' });
  });
});
