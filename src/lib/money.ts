/**
 * Money is always handled as integer minor units (cents, pence, yen…).
 * Floating point is used only for display formatting, never for arithmetic.
 *
 * Rounding policy (documented in docs/DECISIONS.md, D-007):
 *  - Line amount  = quantity × unit price, rounded half away from zero to the currency's minor unit.
 *  - Document discount is allocated across lines in proportion to line amounts using the
 *    largest-remainder method, so allocations always sum exactly to the discount.
 *  - Tax is calculated per line on the discounted line amount and rounded half away from zero.
 *  - Total = subtotal − discount + tax.
 */

/** ISO 4217 minor-unit exponents for currencies that are not 2 decimals. */
const NON_TWO_DECIMAL: Record<string, number> = {
  BIF: 0, CLP: 0, DJF: 0, GNF: 0, ISK: 0, JPY: 0, KMF: 0, KRW: 0, PYG: 0, RWF: 0,
  UGX: 0, UYI: 0, VND: 0, VUV: 0, XAF: 0, XOF: 0, XPF: 0,
  BHD: 3, IQD: 3, JOD: 3, KWD: 3, LYD: 3, OMR: 3, TND: 3,
};

/** Currencies offered in pickers. Any valid ISO code is accepted by the math. */
export const SUPPORTED_CURRENCIES = [
  'USD', 'GBP', 'EUR', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK',
  'JPY', 'SGD', 'HKD', 'INR', 'PKR', 'AED', 'SAR', 'ZAR', 'NGN', 'KES', 'BRL', 'MXN',
  'KWD', 'BHD',
];

export type CurrencyCode = string;

export function isCurrencyCode(code: string): boolean {
  return /^[A-Z]{3}$/.test(code);
}

export function currencyDigits(currency: CurrencyCode): number {
  return NON_TWO_DECIMAL[currency] ?? 2;
}

/** Integer division rounding half away from zero, on BigInt to avoid overflow. */
export function roundDiv(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) throw new Error('Division by zero');
  const negative = numerator < 0n !== denominator < 0n;
  const n = numerator < 0n ? -numerator : numerator;
  const d = denominator < 0n ? -denominator : denominator;
  const q = n / d;
  const r = n % d;
  const rounded = r * 2n >= d ? q + 1n : q;
  return negative ? -rounded : rounded;
}

const toSafeNumber = (v: bigint): number => {
  if (v > BigInt(Number.MAX_SAFE_INTEGER) || v < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new RangeError('Amount exceeds safe range');
  }
  return Number(v);
};

/** Quantities are stored in thousandths (1.5 hours → 1500). */
export const QUANTITY_SCALE = 1000;

export function lineAmount(quantityMilli: number, unitPriceMinor: number): number {
  return toSafeNumber(roundDiv(BigInt(quantityMilli) * BigInt(unitPriceMinor), BigInt(QUANTITY_SCALE)));
}

/** Rates are basis points: 2000 = 20%. */
export function percentOf(amountMinor: number, rateBp: number): number {
  return toSafeNumber(roundDiv(BigInt(amountMinor) * BigInt(rateBp), 10000n));
}

/**
 * Deposit requested on a document: a percentage of the total (half-up) or a fixed amount,
 * never more than the total.
 */
export function depositAmount(totalMinor: number, type: DiscountType, value: number): number {
  if (type === 'none' || value <= 0 || totalMinor <= 0) return 0;
  const raw = type === 'percent' ? percentOf(totalMinor, Math.min(value, 10000)) : value;
  return Math.min(raw, totalMinor);
}

/**
 * Split `total` across `weights` proportionally so the parts sum exactly to `total`
 * (largest remainder method). Deterministic: ties go to the earliest index.
 */
export function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (weights.length === 0) return [];
  if (sum === 0) return weights.map((_, i) => (i === 0 ? total : 0));
  const T = BigInt(total);
  const S = BigInt(sum);
  const base = weights.map((w) => (BigInt(w) * T) / S);
  const remainders = weights.map((w, i) => ({ i, r: (BigInt(w) * T) % S }));
  let left = T - base.reduce((a, b) => a + b, 0n);
  remainders.sort((a, b) => (b.r > a.r ? 1 : b.r < a.r ? -1 : a.i - b.i));
  for (const { i } of remainders) {
    if (left <= 0n) break;
    base[i] = (base[i] ?? 0n) + 1n;
    left -= 1n;
  }
  return base.map(toSafeNumber);
}

export type DiscountType = 'none' | 'percent' | 'amount';

export interface CalcLine {
  quantityMilli: number;
  unitPriceMinor: number;
  taxRateBp: number;
  /** Line discount: basis points for percent, minor units for amount. */
  discountType?: DiscountType;
  discountValue?: number;
}

export interface CalcInput {
  lines: CalcLine[];
  discountType: DiscountType;
  /** basis points for percent, minor units for amount */
  discountValue: number;
  /** Shipping or delivery charge, added after tax and not taxed. */
  shippingMinor?: number;
}

export interface CalcResult {
  /** Line amounts after any line discount. */
  lineAmounts: number[];
  /** Line discount per line (0 when none). */
  lineDiscounts: number[];
  subtotal: number;
  discount: number;
  tax: number;
  shipping: number;
  total: number;
}

/** Discount on one amount, never more than the amount itself. */
export function discountOn(amount: number, type: DiscountType | undefined, value: number | undefined): number {
  const v = Math.max(value ?? 0, 0);
  if (type === 'percent') return percentOf(Math.max(amount, 0), Math.min(v, 10000));
  if (type === 'amount') return Math.min(v, Math.max(amount, 0));
  return 0;
}

export function calculateTotals({ lines, discountType, discountValue, shippingMinor = 0 }: CalcInput): CalcResult {
  const gross = lines.map((l) => lineAmount(l.quantityMilli, l.unitPriceMinor));
  const lineDiscounts = lines.map((l, i) => discountOn(gross[i] ?? 0, l.discountType, l.discountValue));
  const lineAmounts = gross.map((g, i) => g - (lineDiscounts[i] ?? 0));
  const subtotal = lineAmounts.reduce((a, b) => a + b, 0);
  let discount = 0;
  if (discountType === 'percent') discount = percentOf(subtotal, Math.min(Math.max(discountValue, 0), 10000));
  if (discountType === 'amount') discount = Math.min(Math.max(discountValue, 0), Math.max(subtotal, 0));
  const allocations = allocate(discount, lineAmounts.map((a) => Math.max(a, 0)));
  const tax = lines.reduce(
    (acc, l, i) => acc + percentOf((lineAmounts[i] ?? 0) - (allocations[i] ?? 0), l.taxRateBp),
    0,
  );
  const shipping = Math.max(shippingMinor, 0);
  return { lineAmounts, lineDiscounts, subtotal, discount, tax, shipping, total: subtotal - discount + tax + shipping };
}

// ---------------------------------------------------------------------------
// Formatting & parsing
// ---------------------------------------------------------------------------

export function minorToMajorString(minor: number, currency: CurrencyCode): string {
  const digits = currencyDigits(currency);
  const negative = minor < 0;
  const abs = Math.abs(minor).toString().padStart(digits + 1, '0');
  const whole = digits ? abs.slice(0, -digits) : abs;
  const frac = digits ? abs.slice(-digits) : '';
  return `${negative ? '-' : ''}${whole}${digits ? '.' + frac : ''}`;
}

const formatterCache = new Map<string, Intl.NumberFormat>();

/**
 * Locale-formatted money. `display: 'code'` gives the ledger style "USD 1,200.00", used in
 * lists so mixed currencies are unambiguous.
 */
export function formatMoney(minor: number, currency: CurrencyCode, locale = 'en-US', display: 'symbol' | 'code' = 'symbol', opts: { wholeUnits?: boolean } = {}): string {
  const scale = currencyDigits(currency);
  // Whole units only when the amount has no fraction: never hides a real cent.
  const digits = opts.wholeUnits && minor % 10 ** scale === 0 ? 0 : scale;
  const key = `${locale}|${currency}|${display}|${digits}`;
  let fmt = formatterCache.get(key);
  if (!fmt) {
    try {
      fmt = new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        currencyDisplay: display,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });
    } catch {
      fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    }
    formatterCache.set(key, fmt);
  }
  // Division here is display-only; values originate from exact integers.
  return fmt.format(minor / 10 ** scale).replace(/\u00a0/g, ' ');
}

/** True when every amount is a whole unit (e.g. no paisa or cents anywhere). */
export function allWholeUnits(amounts: readonly number[], currency: CurrencyCode): boolean {
  const scale = 10 ** currencyDigits(currency);
  return amounts.every((a) => a % scale === 0);
}

/** "USD 1,200.00" */
export const formatCode = (minor: number, currency: CurrencyCode, locale = 'en-US') => formatMoney(minor, currency, locale, 'code');

/** Number only, grouped: "1,200.00" (for aligned figures inside a single-currency document). */
export function formatAmount(minor: number, currency: CurrencyCode, locale = 'en-US'): string {
  const digits = currencyDigits(currency);
  try {
    return new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(minor / 10 ** digits);
  } catch {
    return minorToMajorString(minor, currency);
  }
}

/**
 * Parse user-entered money text into minor units without floating point.
 * Accepts "1,234.56", "1234,56", "$ 99", "1 200". Returns null when invalid.
 */
export function parseMoneyInput(text: string, currency: CurrencyCode): number | null {
  const digits = currencyDigits(currency);
  let s = text.trim().replace(/[^\d.,\-]/g, '');
  if (!s || s === '-' ) return null;
  const negative = s.startsWith('-');
  s = s.replace(/-/g, '');
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  let decimalSep: string | null = null;
  if (lastDot >= 0 && lastComma >= 0) decimalSep = lastDot > lastComma ? '.' : ',';
  else if (lastDot >= 0) decimalSep = s.split('.').length === 2 && s.length - lastDot - 1 <= Math.max(digits, 2) ? '.' : null;
  else if (lastComma >= 0) decimalSep = s.split(',').length === 2 && s.length - lastComma - 1 <= Math.max(digits, 2) && s.length - lastComma - 1 !== 3 ? ',' : null;
  // "0.001" / ".5": a zero or empty leading group can't be a thousands group.
  if (!decimalSep && (lastDot >= 0 || lastComma >= 0)) {
    const firstGroup = s.split(/[.,]/)[0] ?? '';
    if (firstGroup === '' || /^0+$/.test(firstGroup)) decimalSep = lastDot > lastComma ? '.' : ',';
  }
  let whole = s;
  let frac = '';
  if (decimalSep) {
    const idx = s.lastIndexOf(decimalSep);
    whole = s.slice(0, idx);
    frac = s.slice(idx + 1);
  }
  // Remaining separators must be well-formed thousands groups ("1,234,567").
  if (/[.,]/.test(whole) && !/^\d{1,3}([.,]\d{3})+$/.test(whole)) return null;
  whole = whole.replace(/[.,]/g, '');
  if (!/^\d*$/.test(whole) || !/^\d*$/.test(frac)) return null;
  if (frac.length > digits) {
    if (/[1-9]/.test(frac.slice(digits))) return null; // more precision than the currency allows
    frac = frac.slice(0, digits);
  }
  const minorStr = (whole || '0') + frac.padEnd(digits, '0');
  const value = Number(minorStr);
  if (!Number.isSafeInteger(value)) return null;
  return negative ? -value : value;
}

/** Quantity text ("1.5", "2") → thousandths. */
export function parseQuantityInput(text: string): number | null {
  const s = text.trim().replace(',', '.');
  if (!/^\d+(\.\d{0,3})?$/.test(s)) return null;
  const [w = '0', f = ''] = s.split('.');
  const v = Number(w) * QUANTITY_SCALE + Number(f.padEnd(3, '0'));
  return Number.isSafeInteger(v) ? v : null;
}

export function formatQuantity(quantityMilli: number): string {
  const whole = Math.trunc(quantityMilli / QUANTITY_SCALE);
  const frac = Math.abs(quantityMilli % QUANTITY_SCALE);
  return frac ? `${whole}.${frac.toString().padStart(3, '0').replace(/0+$/, '')}` : `${whole}`;
}

export function formatRateBp(bp: number): string {
  const sign = bp < 0 ? '−' : '';
  const whole = Math.trunc(Math.abs(bp) / 100);
  const frac = Math.abs(bp) % 100;
  return frac ? `${sign}${whole}.${frac.toString().padStart(2, '0').replace(/0+$/, '')}%` : `${sign}${whole}%`;
}

/** "20", "7.5" → basis points. */
export function parseRateInput(text: string): number | null {
  const s = text.trim().replace('%', '').replace(',', '.');
  if (!/^\d{1,3}(\.\d{0,2})?$/.test(s)) return null;
  const [w = '0', f = ''] = s.split('.');
  const bp = Number(w) * 100 + Number(f.padEnd(2, '0'));
  return bp <= 10000 ? bp : null;
}
