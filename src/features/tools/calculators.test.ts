import { addTax, breakEven, hourlyRate, jobPrice, marginFromCostAndPrice, parsePercentInput, priceForMargin, priceForMarkup, removeTax } from './calculators';

describe('margin and markup', () => {
  it('cost 60, price 100 → profit 40, margin 40%, markup 66.67%', () => {
    expect(marginFromCostAndPrice(6000, 10000)).toEqual({ profitMinor: 4000, marginBp: 4000, markupBp: 6667 });
  });
  it('loss and zero cases', () => {
    expect(marginFromCostAndPrice(12000, 10000)).toEqual({ profitMinor: -2000, marginBp: -2000, markupBp: -1667 });
    expect(marginFromCostAndPrice(0, 10000).markupBp).toBeNull();
    expect(marginFromCostAndPrice(500, 0).marginBp).toBeNull();
  });
  it('price for a target margin or markup', () => {
    expect(priceForMargin(6000, 4000)).toBe(10000);
    expect(priceForMargin(3333, 2500)).toBe(4444); // 44.44 → margin 25%
    expect(priceForMargin(6000, 10000)).toBeNull();
    expect(priceForMarkup(6000, 5000)).toBe(9000);
    expect(priceForMarkup(6000, 15000)).toBe(15000);
  });
});

describe('hourly rate', () => {
  it('60k take-home, 6k costs, 25% tax, 25 billable h × 46 weeks', () => {
    const r = hourlyRate({ incomeMinor: 6_000_000, costsMinor: 600_000, taxBp: 2500, billableHoursMilli: 25_000, weeks: 46 })!;
    expect(r.revenueMinor).toBe(8_600_000); // 80k before tax + 6k costs
    expect(r.billableHoursMilli).toBe(1_150_000);
    expect(r.hourlyMinor).toBe(7478); // 74.78
    expect(r.dailyMinor).toBe(59824);
  });
  it('rejects impossible inputs', () => {
    expect(hourlyRate({ incomeMinor: 1, costsMinor: 0, taxBp: 10000, billableHoursMilli: 1000, weeks: 1 })).toBeNull();
    expect(hourlyRate({ incomeMinor: 1, costsMinor: 0, taxBp: 0, billableHoursMilli: 0, weeks: 1 })).toBeNull();
  });
});

describe('break-even', () => {
  it('rounds jobs up', () => {
    expect(breakEven(200_000, 50_000, 10_000)).toEqual({ contributionMinor: 40_000, jobs: 5, revenueMinor: 250_000 });
    expect(breakEven(200_001, 50_000, 10_000)!.jobs).toBe(6);
  });
  it('never breaks even when a job loses money', () => {
    expect(breakEven(1000, 500, 500)).toBeNull();
  });
});

describe('job price', () => {
  it('prices labour, materials and costs for a target margin, then adds tax', () => {
    // 7.5 h × 40.00 = 300.00 labour; + 150.00 materials + 50.00 travel = 500.00 cost.
    const r = jobPrice({ hoursMilli: 7500, hourlyCostMinor: 4000, materialsMinor: 15000, otherCostsMinor: 5000, marginBp: 3750, taxBp: 2000 })!;
    expect(r).toEqual({ labourMinor: 30000, costMinor: 50000, priceMinor: 80000, profitMinor: 30000, taxMinor: 16000, totalMinor: 96000 });
  });

  it('refuses a 100% margin and negative inputs', () => {
    expect(jobPrice({ hoursMilli: 1000, hourlyCostMinor: 100, materialsMinor: 0, otherCostsMinor: 0, marginBp: 10000, taxBp: 0 })).toBeNull();
    expect(jobPrice({ hoursMilli: 1000, hourlyCostMinor: -1, materialsMinor: 0, otherCostsMinor: 0, marginBp: 0, taxBp: 0 })).toBeNull();
  });
});

describe('tax', () => {
  it('adds and removes tax exactly', () => {
    expect(addTax(10000, 2000)).toEqual({ netMinor: 10000, taxMinor: 2000, grossMinor: 12000 });
    expect(removeTax(12000, 2000)).toEqual({ netMinor: 10000, taxMinor: 2000, grossMinor: 12000 });
    const r = removeTax(9999, 1700)!;
    expect(r.netMinor + r.taxMinor).toBe(9999);
  });
});

describe('parsePercentInput', () => {
  it('accepts markups above 100%', () => {
    expect(parsePercentInput('150')).toBe(15000);
    expect(parsePercentInput('7.5%')).toBe(750);
    expect(parsePercentInput('abc')).toBeNull();
    expect(parsePercentInput('101', 10000)).toBeNull();
  });
});
