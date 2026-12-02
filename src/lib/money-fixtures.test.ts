/**
 * Money fixtures from the premium build guide (§5). Preview, database and PDF all use
 * calculateTotals, so these values are what every surface shows.
 */
import { calculateTotals, formatMoney } from './money';

const line = (qty: number, priceMinor: number, taxBp = 0) => ({ quantityMilli: Math.round(qty * 1000), unitPriceMinor: priceMinor, taxRateBp: taxBp });

describe('guide money fixtures', () => {
  it('3 × USD 19.99, 10% discount, 8% tax → USD 58.29', () => {
    const r = calculateTotals({ lines: [line(3, 1999, 800)], discountType: 'percent', discountValue: 1000 });
    expect(r.subtotal).toBe(5997);
    expect(r.discount).toBe(600);
    expect(r.subtotal - r.discount).toBe(5397);
    expect(r.tax).toBe(432);
    expect(r.total).toBe(5829);
    expect(formatMoney(r.total, 'USD')).toBe('$58.29');
  });

  it('zero-decimal JPY', () => {
    const r = calculateTotals({ lines: [line(3, 333, 1000)], discountType: 'none', discountValue: 0 });
    expect(r).toMatchObject({ subtotal: 999, tax: 100, total: 1099 });
    expect(formatMoney(r.total, 'JPY')).toBe('¥1,099');
  });

  it('three-decimal KWD', () => {
    const r = calculateTotals({ lines: [line(2, 12345, 500)], discountType: 'none', discountValue: 0 });
    expect(r).toMatchObject({ subtotal: 24690, tax: 1235, total: 25925 }); // 24.690 + 1.2345→1.235
    expect(formatMoney(r.total, 'KWD')).toMatch(/25\.925/);
  });

  it('two tax rates, a non-taxable line and a fractional quantity', () => {
    const r = calculateTotals({
      lines: [line(1.5, 8000, 2000), line(1, 5000, 500), line(2, 1250, 0)],
      discountType: 'none',
      discountValue: 0,
    });
    // 120.00 @20% = 24.00; 50.00 @5% = 2.50; 25.00 untaxed
    expect(r).toMatchObject({ subtotal: 19500, tax: 2650, total: 22150 });
  });

  it('a zero-value discount changes nothing', () => {
    const a = calculateTotals({ lines: [line(1, 75000)], discountType: 'percent', discountValue: 0 });
    const b = calculateTotals({ lines: [line(1, 75000)], discountType: 'none', discountValue: 0 });
    expect(a).toEqual(b);
    expect(a.total).toBe(75000);
  });

  it('allocates a document discount across taxed lines and keeps residual cents deterministic', () => {
    const r = calculateTotals({ lines: [line(1, 1000, 2000), line(1, 1000, 0), line(1, 1000, 2000)], discountType: 'amount', discountValue: 100 });
    // 100 split 34/33/33 → taxable 966 and 967 → tax 193 + 193 (rounded per line)
    expect(r.discount).toBe(100);
    expect(r.tax).toBe(193 + 193);
    expect(r.total).toBe(3000 - 100 + 386);
  });
});
