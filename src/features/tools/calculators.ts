import { roundDiv } from '@/lib/money';

/**
 * Business calculators (More → Business tools). Same rules as the rest of Opero: money is
 * integer minor units, percentages are basis points (2500 = 25%), hours are thousandths.
 * Every function returns null instead of a number when the inputs can't give a real answer
 * (division by zero, a margin of 100% or more) so the screen can say why.
 */

const n = (v: bigint) => {
  if (v > BigInt(Number.MAX_SAFE_INTEGER) || v < BigInt(Number.MIN_SAFE_INTEGER)) return null;
  return Number(v);
};

/** "25", "7.5", "150%" → basis points, up to `maxBp` (default 1000%). */
export function parsePercentInput(text: string, maxBp = 100000): number | null {
  const s = text.trim().replace('%', '').replace(',', '.');
  if (!/^\d{1,4}(\.\d{0,2})?$/.test(s)) return null;
  const [w = '0', f = ''] = s.split('.');
  const bp = Number(w) * 100 + Number(f.padEnd(2, '0'));
  return bp <= maxBp ? bp : null;
}

// ---------------------------------------------------------------------------
// Profit margin and markup
// ---------------------------------------------------------------------------

export interface MarginResult {
  profitMinor: number;
  /** Profit as a share of the price. Null when the price is 0. */
  marginBp: number | null;
  /** Profit as a share of the cost. Null when the cost is 0. */
  markupBp: number | null;
}

export function marginFromCostAndPrice(costMinor: number, priceMinor: number): MarginResult {
  const profit = priceMinor - costMinor;
  return {
    profitMinor: profit,
    marginBp: priceMinor === 0 ? null : n(roundDiv(BigInt(profit) * 10000n, BigInt(priceMinor))),
    markupBp: costMinor === 0 ? null : n(roundDiv(BigInt(profit) * 10000n, BigInt(costMinor))),
  };
}

/** Price that leaves `marginBp` of the price as profit. Null for a margin of 100% or more. */
export function priceForMargin(costMinor: number, marginBp: number): number | null {
  if (marginBp >= 10000 || marginBp < 0) return null;
  return n(roundDiv(BigInt(costMinor) * 10000n, BigInt(10000 - marginBp)));
}

/** Price that adds `markupBp` of the cost on top. */
export function priceForMarkup(costMinor: number, markupBp: number): number | null {
  if (markupBp < 0) return null;
  return n(roundDiv(BigInt(costMinor) * BigInt(10000 + markupBp), 10000n));
}

// ---------------------------------------------------------------------------
// Hourly rate (what to charge to reach a yearly income)
// ---------------------------------------------------------------------------

export interface RateInput {
  /** Yearly income you want to keep after tax. */
  incomeMinor: number;
  /** Yearly business costs: software, equipment, insurance, rent… */
  costsMinor: number;
  /** Income tax you expect to pay, as a share of profit (0 if you'd rather leave it out). */
  taxBp: number;
  /** Hours you can actually bill each week (thousandths). */
  billableHoursMilli: number;
  /** Weeks you work in a year (after holidays and sick days). */
  weeks: number;
}

export interface RateResult {
  /** Revenue needed in a year. */
  revenueMinor: number;
  hourlyMinor: number;
  /** For an 8-hour day. */
  dailyMinor: number;
  billableHoursMilli: number;
}

export function hourlyRate(i: RateInput): RateResult | null {
  if (i.taxBp >= 10000 || i.taxBp < 0 || i.weeks <= 0 || i.billableHoursMilli <= 0) return null;
  const beforeTax = roundDiv(BigInt(i.incomeMinor) * 10000n, BigInt(10000 - i.taxBp));
  const revenue = beforeTax + BigInt(i.costsMinor);
  const hoursMilli = BigInt(i.billableHoursMilli) * BigInt(i.weeks);
  const hourly = roundDiv(revenue * 1000n, hoursMilli);
  const r = { revenueMinor: n(revenue), hourlyMinor: n(hourly), dailyMinor: n(hourly * 8n), billableHoursMilli: n(hoursMilli) };
  return r.revenueMinor === null || r.hourlyMinor === null || r.dailyMinor === null || r.billableHoursMilli === null ? null : (r as RateResult);
}

// ---------------------------------------------------------------------------
// Break-even
// ---------------------------------------------------------------------------

export interface BreakEvenResult {
  /** What each job leaves after its own costs. */
  contributionMinor: number;
  /** Whole jobs needed to cover the fixed costs. */
  jobs: number;
  /** Revenue from that many jobs. */
  revenueMinor: number;
}

/** Null when a job doesn't cover its own costs (it can never break even). */
export function breakEven(fixedCostsMinor: number, pricePerJobMinor: number, costPerJobMinor: number): BreakEvenResult | null {
  const contribution = pricePerJobMinor - costPerJobMinor;
  if (contribution <= 0 || fixedCostsMinor < 0) return null;
  const jobs = fixedCostsMinor === 0 ? 0 : Math.ceil(fixedCostsMinor / contribution); // both integers
  const revenue = n(BigInt(jobs) * BigInt(pricePerJobMinor));
  return revenue === null ? null : { contributionMinor: contribution, jobs, revenueMinor: revenue };
}

// ---------------------------------------------------------------------------
// Job price (what to quote for a job)
// ---------------------------------------------------------------------------

export interface JobPriceInput {
  /** Hours of work (thousandths). */
  hoursMilli: number;
  /** What an hour of your (or your team's) time costs you. */
  hourlyCostMinor: number;
  materialsMinor: number;
  /** Travel, equipment hire, subcontractors… */
  otherCostsMinor: number;
  /** Profit you want, as a share of the price. */
  marginBp: number;
  taxBp: number;
}

export interface JobPriceResult {
  labourMinor: number;
  costMinor: number;
  /** Price before tax: what goes on the quote's lines. */
  priceMinor: number;
  profitMinor: number;
  taxMinor: number;
  totalMinor: number;
}

/** Null for a margin of 100% or more, or negative inputs. */
export function jobPrice(i: JobPriceInput): JobPriceResult | null {
  if (i.hoursMilli < 0 || i.hourlyCostMinor < 0 || i.materialsMinor < 0 || i.otherCostsMinor < 0 || i.taxBp < 0) return null;
  const labour = n(roundDiv(BigInt(i.hoursMilli) * BigInt(i.hourlyCostMinor), 1000n));
  if (labour === null) return null;
  const cost = labour + i.materialsMinor + i.otherCostsMinor;
  const price = priceForMargin(cost, i.marginBp);
  if (price === null) return null;
  const tax = addTax(price, i.taxBp);
  if (!tax) return null;
  return { labourMinor: labour, costMinor: cost, priceMinor: price, profitMinor: price - cost, taxMinor: tax.taxMinor, totalMinor: tax.grossMinor };
}

// ---------------------------------------------------------------------------
// Sales tax / VAT
// ---------------------------------------------------------------------------

export interface TaxResult {
  netMinor: number;
  taxMinor: number;
  grossMinor: number;
}

/** Adds tax to a net amount. */
export function addTax(netMinor: number, rateBp: number): TaxResult | null {
  if (rateBp < 0) return null;
  const tax = n(roundDiv(BigInt(netMinor) * BigInt(rateBp), 10000n));
  return tax === null ? null : { netMinor, taxMinor: tax, grossMinor: netMinor + tax };
}

/** Takes the tax out of an amount that already includes it. */
export function removeTax(grossMinor: number, rateBp: number): TaxResult | null {
  if (rateBp < 0) return null;
  const net = n(roundDiv(BigInt(grossMinor) * 10000n, BigInt(10000 + rateBp)));
  return net === null ? null : { netMinor: net, taxMinor: grossMinor - net, grossMinor };
}
