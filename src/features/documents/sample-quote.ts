import { currencyDigits, type CurrencyCode } from '@/lib/money';

import { buildSampleDocument, type SampleLine } from './sample-document';
import type { DocumentDetail } from './repo';
import type { SpecSection } from './specs';

/**
 * First-run sample quotes, one per kind of work. Every line, size, price and term is a
 * made-up example, printed for a fictional client, and the screen labels it "Sample".
 * Prices start in US cents and are scaled by a rough whole-number factor per currency so
 * the example reads naturally in rupees, rupiah or yen. Never saved, never used as data.
 */
const SCALE: Partial<Record<string, number>> = {
  PKR: 280, INR: 85, LKR: 300, NPR: 135, BDT: 120, IDR: 16_000, JPY: 150, KRW: 1_400, NGN: 1_500, KES: 130,
  PHP: 58, ZAR: 18, EGP: 50, TRY: 35, MXN: 18, BRL: 5, AED: 4, SAR: 4, QAR: 4, MYR: 4, THB: 35, VND: 25_000,
};

/** Two significant figures, integers only: 89_600 → 90_000, 1_234 → 1_200. */
function nice(n: number): number {
  if (n < 100) return n;
  let step = 1;
  while (n / step >= 100) step *= 10;
  return Math.round(n / step) * step;
}

/** US cents → this currency's minor units, rounded to a friendly figure. */
export function samplePrice(usdCents: number, currency: CurrencyCode): number {
  const scale = SCALE[currency] ?? 1;
  const major100 = usdCents * scale; // hundredths of a major unit
  const digits = currencyDigits(currency);
  // Big-number currencies (scale ≥ 50) get whole units; others keep cents.
  if (scale >= 50 || digits === 0) return nice(Math.round(major100 / 100)) * 10 ** digits;
  return nice(major100) * 10 ** Math.max(0, digits - 2);
}

export type SampleKind = 'installation' | 'trades' | 'services';

export function sampleKind(businessType: string | null | undefined): SampleKind {
  if (businessType === 'Construction & installation') return 'installation';
  if (businessType === 'Trades & repairs' || businessType === 'Cleaning & home services') return 'trades';
  return 'services';
}

export const SAMPLE_CLIENT = 'Sample Client';

export function sampleQuote(kind: SampleKind, currency: CurrencyCode, today: string): DocumentDetail {
  const p = (usdCents: number) => samplePrice(usdCents, currency);
  let lines: SampleLine[];
  let specs: SpecSection[] = [];
  let notes: string;
  let simple = false;

  if (kind === 'installation') {
    simple = true;
    specs = [
      { title: 'Aluminium', rows: [{ label: 'Gauge / thickness', value: '1.6 mm' }, { label: 'Section / channel', value: '100 mm frame' }, { label: 'Colour / finish', value: 'White powder coat' }] },
      { title: 'Glass', rows: [{ label: 'Windows', value: '6 mm clear' }, { label: 'Doors', value: '12 mm tempered' }] },
    ];
    lines = [
      { section: 'Aluminium work', description: 'Sliding windows — 100 mm frame, 1.6 mm, white', unit_price_minor: p(320), measure: { unit: 'ft', countMilli: 12_000, widthMilli: 5_000, heightMilli: 4_000 } },
      { section: 'Aluminium work', description: 'Main door frame — 100 mm, 1.6 mm, white', unit_price_minor: p(400), measure: { unit: 'ft', countMilli: 2_000, widthMilli: 3_500, heightMilli: 7_000 } },
      { section: 'Glass', description: 'Window glass, 6 mm clear', unit_price_minor: p(125), measure: { unit: 'ft', countMilli: 12_000, widthMilli: 5_000, heightMilli: 4_000 } },
      { section: 'Glass', description: 'Door glass, 12 mm tempered', unit_price_minor: p(475), measure: { unit: 'ft', countMilli: 2_000, widthMilli: 3_500, heightMilli: 7_000 } },
      { section: 'Fitting', description: 'Hardware — handles, locks and rollers', unit_price_minor: p(15_000) },
      { section: 'Fitting', description: 'Installation / labour', unit_price_minor: p(13_500) },
      { section: 'Fitting', description: 'Transport and handling', unit_price_minor: p(3_500) },
    ];
    notes = '- Payment: 50% advance, balance on completion\n- Delivery: 3–4 weeks after the advance\n- Warranty: 1 year on fitting\n- Validity: 15 days';
  } else if (kind === 'trades') {
    lines = [
      { section: 'Materials', description: 'Floor tiles 600 × 600 mm, matt grey', unit_price_minor: p(1_800), measure: { unit: 'm', countMilli: 1_000, widthMilli: 4_200, heightMilli: 3_600 } },
      { section: 'Materials', description: 'Tile adhesive and grout', quantity_milli: 6_000, unit: 'bags', unit_price_minor: p(900) },
      { section: 'Labour', description: 'Remove old floor and level', unit_price_minor: p(800), measure: { unit: 'm', countMilli: 1_000, widthMilli: 4_200, heightMilli: 3_600 } },
      { section: 'Labour', description: 'Tiling', unit_price_minor: p(1_400), measure: { unit: 'm', countMilli: 1_000, widthMilli: 4_200, heightMilli: 3_600 } },
      { section: 'Labour', description: 'Skirting', unit_price_minor: p(400), measure: { unit: 'm', countMilli: 1_000, widthMilli: 15_600, heightMilli: null } },
    ];
    notes = '- Start: within 1 week of acceptance\n- Payment: on completion\n- Validity: 30 days';
  } else {
    lines = [
      { section: 'Discovery', description: 'Workshop and brief', unit_price_minor: p(45_000) },
      { section: 'Design', description: 'Design — home and 4 pages', quantity_milli: 20_000, unit: 'hours', unit_price_minor: p(6_000) },
      { section: 'Build', description: 'Build and launch', quantity_milli: 24_000, unit: 'hours', unit_price_minor: p(6_000) },
      { section: 'Build', description: 'Hosting set-up', unit_price_minor: p(12_000) },
    ];
    notes = '- Payment: 50% to start, 50% on launch\n- Timeline: about 4 weeks\n- Validity: 30 days';
  }

  return buildSampleDocument({
    type: 'quote', number: 'QT-0001', currency, today, customerName: SAMPLE_CLIENT, lines, specs, notes,
    tableStyle: simple ? 'simple' : 'full', sectionSubtotals: true, signLines: kind !== 'services', validDays: kind === 'installation' ? 15 : 30,
  });
}
