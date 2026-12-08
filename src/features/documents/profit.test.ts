import { documentProfit } from './profit';

const line = (q: number, price: number, cost: number | null) => ({ quantity_milli: q * 1000, unit_price_minor: price, cost_minor: cost });

describe('documentProfit', () => {
  it('is null until a line has a cost', () => {
    expect(documentProfit([line(1, 10000, null)], 0)).toBeNull();
    expect(documentProfit([], 0)).toBeNull();
  });

  it('uses quantity for both price and cost', () => {
    const p = documentProfit([line(4, 2500, 1500)], 0)!;
    expect(p).toMatchObject({ revenueMinor: 10000, costMinor: 6000, profitMinor: 4000, marginBp: 4000, linesMissingCost: 0 });
  });

  it('takes the discount off revenue, not cost', () => {
    const p = documentProfit([line(1, 10000, 5000)], 1000)!;
    expect(p).toMatchObject({ revenueMinor: 9000, profitMinor: 4000, marginBp: 4444 });
  });

  it('counts lines with no cost instead of guessing', () => {
    const p = documentProfit([line(1, 10000, 2000), line(1, 5000, null), line(1, 0, 0)], 0)!;
    expect(p).toMatchObject({ costMinor: 2000, profitMinor: 13000, linesWithCost: 2, linesMissingCost: 1 });
  });

  it('shows a loss and no margin on a zero total', () => {
    expect(documentProfit([line(1, 1000, 1500)], 0)).toMatchObject({ profitMinor: -500, marginBp: -5000 });
    expect(documentProfit([line(1, 0, 500)], 0)).toMatchObject({ profitMinor: -500, marginBp: null });
  });
});
