import { offersFromStore, periodDays, yearlySavingPercent } from './store';

const phase = (micros: number, period: string) => ({ priceAmountMicros: String(micros), billingPeriod: period });

describe('Play offers', () => {
  it('reads ISO trial periods', () => {
    expect(periodDays('P7D')).toBe(7);
    expect(periodDays('P1W')).toBe(7);
    expect(periodDays('P1M')).toBe(30);
    expect(periodDays('7 days')).toBeNull();
    expect(periodDays(null)).toBeNull();
  });

  it('keeps the plain base plan price and adds a free trial only when Play lists one', () => {
    const offers = offersFromStore([
      { basePlanIdAndroid: 'yearly', offerTokenAndroid: 'trial-y', displayPrice: '$0.00', pricingPhasesAndroid: { pricingPhaseList: [phase(0, 'P7D'), phase(79_990_000, 'P1Y')] } },
      { basePlanIdAndroid: 'yearly', offerTokenAndroid: 'base-y', displayPrice: '$79.99', pricingPhasesAndroid: { pricingPhaseList: [phase(79_990_000, 'P1Y')] } },
      { basePlanIdAndroid: 'monthly', offerTokenAndroid: 'base-m', displayPrice: '$9.99', pricingPhasesAndroid: { pricingPhaseList: [phase(9_990_000, 'P1M')] } },
      // An intro price that isn't free is not a trial.
      { basePlanIdAndroid: 'monthly', offerTokenAndroid: 'intro-m', displayPrice: '$4.99', pricingPhasesAndroid: { pricingPhaseList: [phase(4_990_000, 'P1M'), phase(9_990_000, 'P1M')] } },
    ]);
    expect(offers).toEqual([
      { period: 'monthly', price: '$9.99', unit: 'month', offerToken: 'base-m', priceMicros: 9_990_000, trial: null },
      { period: 'annual', price: '$79.99', unit: 'year', offerToken: 'base-y', priceMicros: 79_990_000, trial: { days: 7, offerToken: 'trial-y' } },
    ]);
    expect(yearlySavingPercent(offers)).toBe(33);
  });

  it('shows no plan without a token', () => {
    expect(offersFromStore([{ basePlanIdAndroid: 'monthly', offerTokenAndroid: null, displayPrice: '$9.99' }])).toEqual([]);
  });
});
