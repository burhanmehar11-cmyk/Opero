import { createCustomer } from '@/features/customers/repo';
import { updateWorkspace } from '@/features/workspace/repo';
import { AppError } from '@/lib/errors';
import { addMonthsLocal } from '@/lib/dates';
import { depositAmount } from '@/lib/money';
import { qrMatrix, qrSvg } from '@/lib/qr';
import { isHttpsUrl } from '@/lib/validation';
import { makeWorkspace, TODAY } from '@/test/fixtures';
import { createTestDb } from '@/test/node-db';

import { renderDocumentHtml } from './pdf-html';
import { businessSnapshot, convertQuoteToInvoice, createDraft, deriveState, getDocument, issueDocument, recordPayment, updateDraft } from './repo';

async function setup(link: string | null = 'https://buy.stripe.com/test_7sI3cd') {
  const db = await createTestDb();
  const ws = await makeWorkspace(db, { payment_link: link });
  const sarah = await createCustomer(db, ws.id, { name: 'Sarah Malik' });
  return { db, ws, sarah };
}

describe('depositAmount', () => {
  it('takes a percentage half-up and caps fixed amounts at the total', () => {
    expect(depositAmount(75_000, 'percent', 3000)).toBe(22_500);
    expect(depositAmount(333, 'percent', 5000)).toBe(167); // 166.5 → 167
    expect(depositAmount(10_000, 'amount', 25_000)).toBe(10_000);
    expect(depositAmount(10_000, 'none', 5000)).toBe(0);
    expect(depositAmount(0, 'percent', 5000)).toBe(0);
  });
});

describe('deposits on documents', () => {
  it('carries a quote deposit to the invoice and shows it as due until paid', async () => {
    const { db, ws, sarah } = await setup();
    const quote = await createDraft(db, ws, { type: 'quote', customerId: sarah.id, items: [{ description: 'Brand identity design', quantity_milli: 1000, unit_price_minor: 75_000 }] }, { today: TODAY });
    await updateDraft(db, ws.id, quote, { deposit_type: 'percent', deposit_value: 3000 });
    expect((await getDocument(db, quote))!.deposit_minor).toBe(22_500);
    await issueDocument(db, ws, quote);

    const inv = await convertQuoteToInvoice(db, ws, quote, { today: TODAY });
    await issueDocument(db, ws, inv);
    let d = (await getDocument(db, inv))!;
    expect(d.deposit_minor).toBe(22_500);
    expect(deriveState(d, TODAY).depositDue).toBe(22_500);

    await recordPayment(db, ws.id, inv, { amount_minor: 10_000, paid_on: TODAY });
    d = (await getDocument(db, inv))!;
    expect(deriveState(d, TODAY).depositDue).toBe(12_500);

    await recordPayment(db, ws.id, inv, { amount_minor: 12_500, paid_on: TODAY });
    d = (await getDocument(db, inv))!;
    const s = deriveState(d, TODAY);
    expect(s.depositDue).toBe(0);
    expect(s.balance).toBe(52_500);
  });

  it('recomputes the deposit when lines change and freezes it on issue', async () => {
    const { db, ws, sarah } = await setup();
    const id = await createDraft(db, ws, { type: 'invoice', customerId: sarah.id, items: [{ description: 'Workshop', quantity_milli: 2000, unit_price_minor: 10_000 }] }, { today: TODAY });
    await updateDraft(db, ws.id, id, { deposit_type: 'percent', deposit_value: 5000 });
    expect((await getDocument(db, id))!.deposit_minor).toBe(10_000);
    await updateDraft(db, ws.id, id, { discount_type: 'amount', discount_value: 5_000 });
    expect((await getDocument(db, id))!.deposit_minor).toBe(7_500);
    await issueDocument(db, ws, id);
    await expect(updateDraft(db, ws.id, id, { deposit_value: 1000 })).rejects.toBeInstanceOf(AppError);
    expect((await getDocument(db, id))!.deposit_minor).toBe(7_500);
  });

  it('rejects a deposit over 100%', async () => {
    const { db, ws } = await setup();
    const id = await createDraft(db, ws, { type: 'quote' }, { today: TODAY });
    await expect(updateDraft(db, ws.id, id, { deposit_type: 'percent', deposit_value: 10_001 })).rejects.toThrow('100%');
  });
});

describe('payment link', () => {
  it('accepts only full https links', () => {
    expect(isHttpsUrl('https://buy.stripe.com/abc')).toBe(true);
    expect(isHttpsUrl('https://paypal.me/northlight/750')).toBe(true);
    expect(isHttpsUrl('http://example.com')).toBe(false);
    expect(isHttpsUrl('buy.stripe.com/abc')).toBe(false);
    expect(isHttpsUrl('https://localhost')).toBe(false);
    expect(isHttpsUrl('javascript:alert(1)')).toBe(false);
  });

  it('is copied onto new drafts and printed with a QR code while money is owed', async () => {
    const { db, ws, sarah } = await setup();
    const id = await createDraft(db, ws, { type: 'invoice', customerId: sarah.id, items: [{ description: 'Design', quantity_milli: 1000, unit_price_minor: 75_000 }] }, { today: TODAY });
    await issueDocument(db, ws, id);
    // Changing the workspace link later never changes the issued invoice.
    await updateWorkspace(db, ws.id, { payment_link: 'https://paypal.me/other' });
    let d = (await getDocument(db, id))!;
    expect(d.payment_link).toBe('https://buy.stripe.com/test_7sI3cd');
    const html = renderDocumentHtml({ doc: d, business: businessSnapshot(ws), customer: null, locale: 'en-US', today: TODAY });
    expect(html).toContain('Pay online');
    expect(html).toContain('https://buy.stripe.com/test_7sI3cd');
    expect(html).toContain('<svg');

    await recordPayment(db, ws.id, id, { amount_minor: 75_000, paid_on: TODAY });
    d = (await getDocument(db, id))!;
    expect(renderDocumentHtml({ doc: d, business: businessSnapshot(ws), customer: null, locale: 'en-US', today: TODAY })).not.toContain('Pay online');
  });

  it('rejects a non-https workspace link', async () => {
    const { db, ws } = await setup(null);
    await expect(updateWorkspace(db, ws.id, { payment_link: 'http://pay.example.com' })).rejects.toThrow('https://');
  });

  it('builds a scannable QR matrix', () => {
    const m = qrMatrix('https://buy.stripe.com/test_7sI3cd');
    expect(m.size).toBeGreaterThanOrEqual(21);
    expect(m.viewBox).toBe(m.size + 8);
    expect(m.path.length).toBeGreaterThan(100);
    expect(qrSvg('https://example.com/ü')).toContain('viewBox');
  });
});

describe('addMonthsLocal', () => {
  it('clamps to month end and crosses years', () => {
    expect(addMonthsLocal('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsLocal('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonthsLocal('2026-11-15', 3)).toBe('2027-02-15');
    expect(addMonthsLocal('2026-03-31', -1)).toBe('2026-02-28');
  });
});
