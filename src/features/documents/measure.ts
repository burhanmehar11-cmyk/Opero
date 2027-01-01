import { formatQuantity, roundDiv } from '@/lib/money';

/**
 * Size-based lines (glass, aluminium, tiles, flooring, painting): pieces × width × height
 * gives the area, or pieces × length gives the length, and the line's quantity and unit
 * come from that. Integer maths in thousandths, rounded half-up like all quantities.
 */
export const MEASURE_UNITS = ['ft', 'in', 'm', 'cm', 'mm'] as const;
export type MeasureUnit = (typeof MEASURE_UNITS)[number];

export interface Measure {
  unit: MeasureUnit;
  /** Pieces, in thousandths (1000 = 1). */
  countMilli: number;
  /** Width (or length), in thousandths of `unit`. */
  widthMilli: number;
  /** Height in thousandths of `unit`; null = a length, not an area. */
  heightMilli: number | null;
}

const IMPERIAL = new Set<MeasureUnit>(['ft', 'in']);
/** How many of `unit` make one foot or one metre. */
const PER_BASE: Record<MeasureUnit, number> = { ft: 1, in: 12, m: 1, cm: 100, mm: 1000 };

/** The unit the quantity is priced in: sq ft / m² for areas, ft / m for lengths. */
export function measuredUnit(m: Pick<Measure, 'unit' | 'heightMilli'>): string {
  const imperial = IMPERIAL.has(m.unit);
  if (m.heightMilli === null) return imperial ? 'ft' : 'm';
  return imperial ? 'sq ft' : 'm²';
}

/** Quantity in thousandths of `measuredUnit`. Returns 0 when the size rounds to nothing. */
export function measuredQuantity(m: Measure): number {
  const per = BigInt(PER_BASE[m.unit]);
  const q = m.heightMilli === null
    ? roundDiv(BigInt(m.countMilli) * BigInt(m.widthMilli), 1000n * per)
    : roundDiv(BigInt(m.countMilli) * BigInt(m.widthMilli) * BigInt(m.heightMilli), 1_000_000n * per * per);
  return q > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(q);
}

/** One length already in feet or metres: the size says nothing the quantity doesn't. */
export function measureIsTrivial(m: Measure): boolean {
  return m.countMilli === 1000 && m.heightMilli === null && (m.unit === 'ft' || m.unit === 'm');
}

/** "100 × 7 ft × 3.5 ft = 2450 sq ft"; a single piece drops the "1 ×". */
export function formatMeasure(m: Measure): string {
  if (measureIsTrivial(m)) return `${formatQuantity(m.widthMilli)} ${m.unit}`;
  const parts = [`${formatQuantity(m.widthMilli)} ${m.unit}`];
  if (m.heightMilli !== null) parts.push(`${formatQuantity(m.heightMilli)} ${m.unit}`);
  const count = m.countMilli === 1000 ? '' : `${formatQuantity(m.countMilli)} × `;
  return `${count}${parts.join(' × ')} = ${formatQuantity(measuredQuantity(m))} ${measuredUnit(m)}`;
}

/** A stored line's measurement, or null for an ordinary line. */
export function lineMeasure(i: { measure_unit?: string | null; measure_count_milli?: number | null; measure_width_milli?: number | null; measure_height_milli?: number | null }): Measure | null {
  if (!i.measure_unit || !(MEASURE_UNITS as readonly string[]).includes(i.measure_unit) || !i.measure_count_milli || !i.measure_width_milli) return null;
  return { unit: i.measure_unit as MeasureUnit, countMilli: i.measure_count_milli, widthMilli: i.measure_width_milli, heightMilli: i.measure_height_milli ?? null };
}
