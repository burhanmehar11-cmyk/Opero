import { sampleDocument } from '@/features/documents/sample-document';

import { planInvoiceAlerts } from './invoice-alerts';

jest.mock('expo-notifications', () => ({}));

describe('invoice due alerts', () => {
  const base = sampleDocument({ currency: 'USD', today: '2026-12-01' });
  const now = new Date('2026-12-20T12:00:00Z');
  const opts = { timezone: 'Asia/Karachi', locale: 'en-US', now };

  it('plans alerts at 9:00 local time and skips the past, paid invoices and drafts', () => {
    const docs = [
      { ...base, id: 'a', number: 'INV-1', customer_name: 'Sarah', due_date: '2026-12-24' },
      { ...base, id: 'b', due_date: '2026-12-24', paid_minor: base.total_minor },
      { ...base, id: 'c', due_date: '2026-12-24', status: 'draft' as const },
    ];
    const plan = planInvoiceAlerts(docs, [-5, -3, 0, 1], opts);
    expect(plan.map((p) => p.at.toISOString())).toEqual(['2026-12-21T04:00:00.000Z', '2026-12-24T04:00:00.000Z', '2026-12-25T04:00:00.000Z']);
    expect(plan[0]!.title).toBe('INV-1 for Sarah is due in 3 days');
    expect(plan[2]!.title).toBe('INV-1 for Sarah is 1 day overdue');
    expect(plan[0]!.body).toContain('USD');
    expect(plan[0]!.url).toBe('/documents/a');
  });

  it('is off without offsets', () => {
    expect(planInvoiceAlerts([{ ...base, due_date: '2026-12-24' }], [], opts)).toEqual([]);
  });
});
