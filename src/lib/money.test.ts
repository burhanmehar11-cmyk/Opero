import {
  allocate,
  calculateTotals,
  currencyDigits,
  formatMoney,
  formatQuantity,
  formatRateBp,
  lineAmount,
  minorToMajorString,
  parseMoneyInput,
  parseQuantityInput,
  parseRateInput,
  roundDiv,
} from './money';

describe('roundDiv', () => {
  it('rounds half away from zero', () => {
    expect(roundDiv(5n, 2n)).toBe(3n);
    expect(roundDiv(-5n, 2n)).toBe(-3n);
    expect(roundDiv(4n, 3n)).toBe(1n);
    expect(roundDiv(2n, 3n)).toBe(1n);
  });
});

describe('lineAmount', () => {
  it('multiplies thousandth quantities exactly', () => {
    expect(lineAmount(1500, 8000)).toBe(12000); // 1.5 × 80.00
    expect(lineAmount(333, 100)).toBe(33); // 0.333 × 1.00 = 0.333 → 0.33
    expect(lineAmount(335, 100)).toBe(34); // 0.335 → 0.34 (half up)
  });
  it('handles large values without float error', () => {
    expect(lineAmount(1_000_000_000, 999_999_99)).toBe(99_999_999_000_000);
  });
});

describe('allocate', () => {
  it('always sums to the total', () => {
    const parts = allocate(100, [1, 1, 1]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(100);
    expect(parts).toEqual([34, 33, 33]);
  });
  it('gives everything to the first line when weights are zero', () => {
    expect(allocate(10, [0, 0])).toEqual([10, 0]);
  });
});

describe('calculateTotals', () => {
  it('computes subtotal, discount, tax and total deterministically', () => {
    const r = calculateTotals({
      lines: [
        { quantityMilli: 1000, unitPriceMinor: 50000, taxRateBp: 2000 },
        { quantityMilli: 3000, unitPriceMinor: 8000, taxRateBp: 0 },
      ],
      discountType: 'percent',
      discountValue: 1000, // 10%
    });
    expect(r.subtotal).toBe(74000);
    expect(r.discount).toBe(7400);
    // discount allocated 5000 / 2400; tax 20% of 45000 = 9000
    expect(r.tax).toBe(9000);
    expect(r.total).toBe(74000 - 7400 + 9000);
  });

  it('caps fixed discounts at the subtotal', () => {
    const r = calculateTotals({
      lines: [{ quantityMilli: 1000, unitPriceMinor: 1000, taxRateBp: 0 }],
      discountType: 'amount',
      discountValue: 5000,
    });
    expect(r.discount).toBe(1000);
    expect(r.total).toBe(0);
  });

  it('returns zeros for no lines', () => {
    expect(calculateTotals({ lines: [], discountType: 'none', discountValue: 0 }).total).toBe(0);
  });
});

describe('currency precision', () => {
  it('knows zero- and three-decimal currencies', () => {
    expect(currencyDigits('JPY')).toBe(0);
    expect(currencyDigits('KWD')).toBe(3);
    expect(currencyDigits('GBP')).toBe(2);
  });
  it('formats with the right digits', () => {
    expect(formatMoney(123456, 'USD', 'en-US')).toBe('$1,234.56');
    expect(formatMoney(1234, 'JPY', 'en-US')).toBe('¥1,234');
    expect(minorToMajorString(5, 'USD')).toBe('0.05');
    expect(minorToMajorString(-150, 'USD')).toBe('-1.50');
    expect(minorToMajorString(1500, 'KWD')).toBe('1.500');
  });
});

describe('parseMoneyInput', () => {
  it.each([
    ['500', 'USD', 50000],
    ['$1,234.56', 'USD', 123456],
    ['1.234,56', 'EUR', 123456],
    ['1234,5', 'EUR', 123450],
    ['1,234', 'USD', 123400],
    ['0.5', 'USD', 50],
    ['1 200', 'GBP', 120000],
    ['1234', 'JPY', 1234],
    ['1.250', 'KWD', 1250],
  ])('%s %s → %d', (input, ccy, expected) => {
    expect(parseMoneyInput(input, ccy)).toBe(expected);
  });
  it.each([[''], ['abc'], ['1.2.3x'], ['0.001']])('rejects %s', (input) => {
    expect(parseMoneyInput(input, 'USD')).toBeNull();
  });
});

describe('quantity and rate parsing', () => {
  it('parses quantities', () => {
    expect(parseQuantityInput('1.5')).toBe(1500);
    expect(parseQuantityInput('2')).toBe(2000);
    expect(parseQuantityInput('0.125')).toBe(125);
    expect(parseQuantityInput('1.2345')).toBeNull();
    expect(formatQuantity(1500)).toBe('1.5');
    expect(formatQuantity(2000)).toBe('2');
  });
  it('parses rates', () => {
    expect(parseRateInput('20')).toBe(2000);
    expect(parseRateInput('7.5%')).toBe(750);
    expect(parseRateInput('101')).toBeNull();
  });
});

describe('code display', () => {
  it('formats ledger-style amounts', () => {
    const { formatCode, formatAmount } = jest.requireActual('./money') as typeof import('./money');
    expect(formatCode(120000, 'USD')).toBe('USD 1,200.00');
    expect(formatCode(1234, 'JPY')).toBe('JPY 1,234');
    expect(formatAmount(75000, 'USD')).toBe('750.00');
  });
});

describe('formatRateBp', () => {
  it('keeps the sign on small negative rates', () => {
    expect(formatRateBp(2000)).toBe('20%');
    expect(formatRateBp(750)).toBe('7.5%');
    expect(formatRateBp(-50)).toBe('−0.5%');
    expect(formatRateBp(-4444)).toBe('−44.44%');
  });
});

describe('line discounts and shipping', () => {
  it('discounts each line before the document discount and tax, and adds untaxed shipping', () => {
    const t = calculateTotals({
      lines: [
        { quantityMilli: 2000, unitPriceMinor: 10_000, taxRateBp: 1000, discountType: 'percent', discountValue: 1000 }, // 200 − 20 = 180
        { quantityMilli: 1000, unitPriceMinor: 5_000, taxRateBp: 0, discountType: 'amount', discountValue: 9_999 }, // capped at 50
      ],
      discountType: 'none',
      discountValue: 0,
      shippingMinor: 1_500,
    });
    expect(t.lineDiscounts).toEqual([2_000, 5_000]);
    expect(t.lineAmounts).toEqual([18_000, 0]);
    expect(t.subtotal).toBe(18_000);
    expect(t.tax).toBe(1_800);
    expect(t.shipping).toBe(1_500);
    expect(t.total).toBe(18_000 + 1_800 + 1_500);
  });

  it('leaves old documents unchanged', () => {
    const t = calculateTotals({ lines: [{ quantityMilli: 1000, unitPriceMinor: 1_000, taxRateBp: 0 }], discountType: 'none', discountValue: 0 });
    expect(t).toMatchObject({ lineDiscounts: [0], shipping: 0, total: 1_000 });
  });
});
