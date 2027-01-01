import { z } from 'zod';

/**
 * Specification sections printed before the prices, e.g. "Aluminium" → Brand, Gauge,
 * Colour. Stored as JSON on the document. Text only: they never change any amount.
 */
export interface SpecRow { label: string; value: string }
export interface SpecSection { title: string; rows: SpecRow[] }

export const SPEC_LIMITS = { sections: 12, rows: 20, title: 60, label: 60, value: 300 } as const;

export const specSectionsSchema = z
  .array(z.object({
    title: z.string().trim().max(SPEC_LIMITS.title, `Up to ${SPEC_LIMITS.title} characters`),
    rows: z.array(z.object({
      label: z.string().trim().max(SPEC_LIMITS.label, `Up to ${SPEC_LIMITS.label} characters`),
      value: z.string().trim().max(SPEC_LIMITS.value, `Up to ${SPEC_LIMITS.value} characters`),
    })).max(SPEC_LIMITS.rows, `Up to ${SPEC_LIMITS.rows} rows in a section`),
  }))
  .max(SPEC_LIMITS.sections, `Up to ${SPEC_LIMITS.sections} sections`);

/** Drops rows with no value (a label alone prints nothing useful) and sections left empty. */
export function cleanSpecs(sections: SpecSection[]): SpecSection[] {
  return sections
    .map((s) => ({ title: s.title.trim(), rows: s.rows.map((r) => ({ label: r.label.trim(), value: r.value.trim() })).filter((r) => r.value) }))
    .filter((s) => s.rows.length > 0);
}

/** Tolerant reader for stored JSON: anything malformed reads as no specifications. */
export function parseSpecs(json: string | null | undefined): SpecSection[] {
  if (!json) return [];
  try {
    const v: unknown = JSON.parse(json);
    const r = specSectionsSchema.safeParse(v);
    return r.success ? cleanSpecs(r.data) : [];
  } catch {
    return [];
  }
}

export function specsJson(sections: SpecSection[] | null | undefined): string | null {
  const clean = cleanSpecs(sections ?? []);
  return clean.length ? JSON.stringify(clean) : null;
}

/**
 * Starting points for common trades: row names only, never values — the user types what
 * they actually supply.
 */
export const SPEC_PRESETS: { title: string; labels: string[] }[] = [
  { title: 'Aluminium', labels: ['Brand', 'Gauge / thickness', 'Section / channel', 'Colour / finish', 'Measurement'] },
  { title: 'Glass', labels: ['Glass type', 'Thickness', 'Colour / tint', 'Measurement'] },
  { title: 'Hardware', labels: ['Brand', 'Handles & locks', 'Hinges / rollers', 'Finish'] },
  { title: 'Materials', labels: ['Brand', 'Grade / model', 'Colour', 'Size'] },
  { title: 'Scope of work', labels: ['Work', 'Site', 'Timeline'] },
];
