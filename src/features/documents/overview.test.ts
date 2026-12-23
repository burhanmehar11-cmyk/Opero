import { inPeriod, invoiceOverview } from './overview';
import { sampleDocument } from './sample-document';

describe('periods', () => {
  it('handles month and year edges', () => {
    expect(inPeriod('2026-12-01', 'this_month', '2026-12-23')).toBe(true);
    expect(inPeriod('2026-11-30', 'last_month', '2026-12-23')).toBe(true);
    expect(inPeriod('2025-12-15', 'last_month', '2026-01-05')).toBe(true);
    expect(inPeriod('2026-01-01', 'this_year', '2026-12-23')).toBe(true);
    expect(inPeriod('2025-06-01', 'last_year', '2026-12-23')).toBe(true);
    expect(inPeriod('2025-06-01', 'this_year', '2026-12-23')).toBe(false);
  });
});

describe('invoice overview', () => {
  it('sums paid, unpaid and overdue in one currency', () => {
    const base = sampleDocument({ currency: 'USD', today: '2026-12-01' }); // total 192,000
    const docs = [
      { ...base, id: 'a', paid_minor: 50_000, due_date: '2026-12-10' }, // overdue 142,000
      { ...base, id: 'b', paid_minor: 0, due_date: '2026-12-31' }, // unpaid 192,000
      { ...base, id: 'c', paid_minor: 192_000 }, // paid
      { ...base, id: 'd', status: 'draft' as const },
      { ...base, id: 'e', currency: 'EUR' },
    ];
    expect(invoiceOverview(docs, 'USD', '2026-12-23')).toEqual({ paid: 242_000, unpaid: 334_000, overdue: 142_000, count: 3 });
  });
});
