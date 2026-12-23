import { marginFromCostAndPrice } from '@/features/tools/calculators';
import { discountOn, lineAmount, type DiscountType } from '@/lib/money';

/**
 * Profit on a quote or invoice, from the private per-unit cost on each line. Revenue is what
 * the customer pays before tax (subtotal − discount); tax is passed on, not earned. Lines
 * without a cost are counted, not guessed: the screen says how many are missing.
 */
export interface DocumentProfit {
  revenueMinor: number;
  costMinor: number;
  profitMinor: number;
  /** Profit as a share of revenue. Null when revenue is 0. */
  marginBp: number | null;
  linesWithCost: number;
  linesMissingCost: number;
}

interface ProfitLine {
  quantity_milli: number;
  unit_price_minor: number;
  cost_minor: number | null;
  discount_type?: DiscountType;
  discount_value?: number;
}

/** Null when no line has a cost yet, so nothing is shown. */
export function documentProfit(items: ProfitLine[], discountMinor: number): DocumentProfit | null {
  const withCost = items.filter((i) => i.cost_minor !== null && i.cost_minor !== undefined);
  if (!withCost.length) return null;
  // Line discounts come off the line before the document discount, as in calculateTotals.
  const subtotal = items.reduce((a, i) => {
    const gross = lineAmount(i.quantity_milli, i.unit_price_minor);
    return a + gross - discountOn(gross, i.discount_type, i.discount_value);
  }, 0);
  const revenue = subtotal - Math.max(discountMinor, 0);
  const cost = withCost.reduce((a, i) => a + lineAmount(i.quantity_milli, i.cost_minor!), 0);
  const m = marginFromCostAndPrice(cost, revenue);
  return {
    revenueMinor: revenue,
    costMinor: cost,
    profitMinor: m.profitMinor,
    marginBp: revenue > 0 ? m.marginBp : null,
    linesWithCost: withCost.length,
    linesMissingCost: items.length - withCost.length,
  };
}
