import { createCustomer } from '@/features/customers/repo';
import { createDraft, issueDocument, markAccepted, recordPayment, updateDraft } from '@/features/documents/repo';
import { makeWorkspace } from '@/test/fixtures';
import { createTestDb } from '@/test/node-db';

import { buildChaseMessage, listChase, logReminder, smsUrl, whatsappUrl } from './repo';

const TODAY = '2026-12-02';
const line = (price: number) => [{ description: 'Brand identity design', quantity_milli: 1000, unit_price_minor: price }];

async function setup() {
  const db = await createTestDb();
  const ws = await makeWorkspace(db, { payment_terms_days: 14, quote_validity_days: 30, payment_link: 'https://buy.stripe.com/test_1' });
  const sarah = await createCustomer(db, ws.id, { name: 'Sarah Malik', phone: '+44 7700 900123', email: 'sarah@example.com' });
  const tom = await createCustomer(db, ws.id, { name: 'Tom Reid', phone: '07700 900456' });
  return { db, ws, sarah, tom };
}

async function issued(db: Awaited<ReturnType<typeof setup>>['db'], ws: Awaited<ReturnType<typeof setup>>['ws'], type: 'quote' | 'invoice', customerId: string, issueDate: string, price = 75_000) {
  const id = await createDraft(db, ws, { type, customerId, items: line(price), issueDate }, { today: issueDate });
  await issueDocument(db, ws, id);
  return id;
}

describe('listChase', () => {
  it('lists overdue first, then deposits, due soon and quotes waiting — and skips paid and fresh documents', async () => {
    const { db, ws, sarah, tom } = await setup();
    const overdue = await issued(db, ws, 'invoice', sarah.id, '2026-11-01'); // due 15 Nov
    const dueSoon = await issued(db, ws, 'invoice', tom.id, '2026-11-20'); // due 4 Dec
    const paid = await issued(db, ws, 'invoice', tom.id, '2026-11-01');
    await recordPayment(db, ws.id, paid, { amount_minor: 75_000, paid_on: '2026-11-10' });
    const deposit = await createDraft(db, ws, { type: 'invoice', customerId: tom.id, items: line(100_000), issueDate: TODAY }, { today: TODAY });
    await updateDraft(db, ws.id, deposit, { deposit_type: 'percent', deposit_value: 2500 });
    await issueDocument(db, ws, deposit);
    const waiting = await issued(db, ws, 'quote', sarah.id, '2026-11-25');
    await issued(db, ws, 'quote', tom.id, TODAY); // too fresh
    const accepted = await issued(db, ws, 'quote', tom.id, '2026-11-01');
    await markAccepted(db, ws.id, accepted);

    const list = await listChase(db, ws.id, TODAY);
    expect(list.map((i) => [i.doc.id, i.reason, i.amount, i.days])).toEqual([
      [overdue, 'overdue', 75_000, 17],
      [deposit, 'deposit_due', 25_000, 0],
      [dueSoon, 'due_soon', 75_000, 2],
      [waiting, 'quote_waiting', 75_000, 7],
    ]);
    expect(list[0]!.customer).toEqual({ name: 'Sarah Malik', phone: '+44 7700 900123', email: 'sarah@example.com' });
  });

  it('moves a document down after a reminder is opened, without hiding it', async () => {
    const { db, ws, sarah, tom } = await setup();
    const a = await issued(db, ws, 'invoice', sarah.id, '2026-11-01');
    const b = await issued(db, ws, 'invoice', tom.id, '2026-11-05');
    let list = await listChase(db, ws.id, TODAY);
    expect(list.map((i) => i.doc.id)).toEqual([a, b]);
    await logReminder(db, ws.id, list[0]!.doc, 'whatsapp');
    list = await listChase(db, ws.id, TODAY);
    expect(list.map((i) => [i.doc.id, i.remindedRecently])).toEqual([[b, false], [a, true]]);
    expect(list[1]!.lastRemindedAt).not.toBeNull();
    // Two days later it's back at the top.
    list = await listChase(db, ws.id, TODAY, { now: new Date(Date.now() + 3 * 86_400_000) });
    expect(list[0]!.doc.id).toBe(a);
  });
});

describe('chase messages', () => {
  it('uses only recorded facts and includes the payment link', async () => {
    const { db, ws, sarah } = await setup();
    await issued(db, ws, 'invoice', sarah.id, '2026-11-01');
    const [item] = await listChase(db, ws.id, TODAY);
    const text = buildChaseMessage(item!, { businessName: ws.name, senderName: null, locale: 'en-US' });
    expect(text).toContain('Hi Sarah,');
    expect(text).toContain('invoice INV-0001');
    expect(text).toContain('USD 750.00');
    expect(text).toContain('Nov 15');
    expect(text).toContain('Pay online: https://buy.stripe.com/test_1');
    expect(text).toContain(ws.name);
  });

  it('only puts international numbers into WhatsApp links', () => {
    expect(whatsappUrl('+44 7700 900123', 'Hi')).toBe('https://wa.me/447700900123?text=Hi');
    expect(whatsappUrl('0044 7700 900123', 'Hi')).toBe('https://wa.me/447700900123?text=Hi');
    expect(whatsappUrl('07700 900456', 'Hi there')).toBe('https://wa.me/?text=Hi%20there');
    expect(whatsappUrl(null, 'Hi')).toBe('https://wa.me/?text=Hi');
    expect(smsUrl('+1 (555) 010-9999', 'Hi', 'ios')).toBe('sms:+15550109999&body=Hi');
    expect(smsUrl('+1 (555) 010-9999', 'Hi', 'android')).toBe('sms:+15550109999?body=Hi');
  });
});
