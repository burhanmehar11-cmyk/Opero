import { DOCUMENT_ACCENTS, DOCUMENT_SECONDS, isHexColor } from '@/theme/document-colors';

/**
 * Document templates (D-047). Every template is the same document — same data, totals and
 * page breaks — drawn with a different header, table and totals style. One free template per
 * style; the rest need Pro. Issued documents keep the template they were issued with.
 */
export type TemplateCategory = 'simple' | 'classic' | 'professional' | 'colorful' | 'geometric' | 'creative';

export const TEMPLATE_CATEGORIES: { id: TemplateCategory; label: string }[] = [
  { id: 'simple', label: 'Simple' },
  { id: 'classic', label: 'Classic' },
  { id: 'professional', label: 'Professional' },
  { id: 'colorful', label: 'Colorful' },
  { id: 'geometric', label: 'Geometric' },
  { id: 'creative', label: 'Creative' },
];

export type AccentId = (typeof DOCUMENT_ACCENTS)[number]['id'];
export type SecondId = keyof typeof DOCUMENT_SECONDS;

/** Header layouts. "Filled" headers put white text on the accent. */
export type HeaderKind =
  | 'plain' | 'letterhead' | 'stripe' | 'sidebar' | 'ruled'
  | 'band' | 'split' | 'diagonal' | 'wave' | 'blocks' | 'dots' | 'gradient'
  | 'corners' | 'arrow' | 'circles' | 'ribbon';

export const FILLED_HEADERS: ReadonlySet<HeaderKind> = new Set(['band', 'split', 'diagonal', 'wave', 'blocks', 'dots', 'gradient']);

export interface DocTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  pro: boolean;
  accent: AccentId;
  second?: SecondId;
  header: HeaderKind;
  /** Title type: modern sans, serif, or wide capitals. */
  font: 'sans' | 'serif' | 'caps';
  /** Table header: a rule, filled with the accent, near-black, or a soft tint. */
  table: 'line' | 'fill' | 'dark' | 'tint';
  rows: 'lines' | 'zebra' | 'grid';
  /** Totals: plain rows, a filled total bar, or a tinted panel. */
  totals: 'plain' | 'bar' | 'box';
}

const T = (id: string, name: string, category: TemplateCategory, pro: boolean, accent: AccentId, header: HeaderKind, font: DocTemplate['font'], table: DocTemplate['table'], rows: DocTemplate['rows'], totals: DocTemplate['totals'], second?: SecondId): DocTemplate => ({
  id, name, category, pro, accent, header, font, table, rows, totals, second,
});

export const TEMPLATES: DocTemplate[] = [
  T('simple-clean', 'Clean', 'simple', false, 'black', 'plain', 'sans', 'line', 'lines', 'plain'),
  T('simple-air', 'Air', 'simple', true, 'cobalt', 'stripe', 'sans', 'tint', 'lines', 'plain'),
  T('simple-grid', 'Grid', 'simple', true, 'slate', 'plain', 'caps', 'line', 'grid', 'box'),
  T('simple-ledger', 'Ledger', 'simple', true, 'black', 'letterhead', 'caps', 'dark', 'zebra', 'bar'),

  T('classic', 'Classic', 'classic', false, 'cobalt', 'plain', 'serif', 'line', 'lines', 'plain'),
  T('classic-navy', 'Navy', 'classic', true, 'navy', 'ruled', 'serif', 'line', 'lines', 'box'),
  T('classic-letter', 'Letterhead', 'classic', true, 'emerald', 'letterhead', 'serif', 'tint', 'lines', 'plain'),
  T('classic-ink', 'Ink', 'classic', true, 'black', 'ruled', 'serif', 'dark', 'zebra', 'bar'),

  T('pro-band', 'Executive', 'professional', false, 'navy', 'band', 'sans', 'dark', 'zebra', 'bar'),
  T('pro-sidebar', 'Sidebar', 'professional', true, 'slate', 'sidebar', 'sans', 'fill', 'lines', 'box'),
  T('pro-corporate', 'Corporate', 'professional', true, 'cobalt', 'split', 'sans', 'fill', 'zebra', 'bar'),
  T('pro-gold', 'Gold line', 'professional', true, 'black', 'band', 'caps', 'dark', 'lines', 'bar', 'gold'),

  T('color-teal', 'Lagoon', 'colorful', false, 'teal', 'band', 'sans', 'fill', 'zebra', 'bar'),
  T('color-coral', 'Coral', 'colorful', true, 'coral', 'stripe', 'sans', 'tint', 'zebra', 'box'),
  T('color-plum', 'Plum', 'colorful', true, 'plum', 'gradient', 'sans', 'fill', 'lines', 'bar', 'blush'),
  T('color-rose', 'Rose', 'colorful', true, 'rose', 'dots', 'sans', 'tint', 'zebra', 'bar'),

  T('geo-diagonal', 'Diagonal', 'geometric', false, 'navy', 'diagonal', 'sans', 'dark', 'zebra', 'bar', 'sky'),
  T('geo-corners', 'Corners', 'geometric', true, 'emerald', 'corners', 'caps', 'fill', 'lines', 'bar', 'mint'),
  T('geo-arrow', 'Arrow', 'geometric', true, 'emerald', 'arrow', 'caps', 'dark', 'zebra', 'bar'),
  T('geo-blocks', 'Blocks', 'geometric', true, 'cobalt', 'blocks', 'sans', 'fill', 'zebra', 'bar', 'sky'),

  T('creative-wave', 'Wave', 'creative', false, 'cobalt', 'wave', 'sans', 'fill', 'zebra', 'bar', 'sky'),
  T('creative-circles', 'Circles', 'creative', true, 'amber', 'circles', 'sans', 'tint', 'lines', 'box', 'gold'),
  T('creative-ribbon', 'Ribbon', 'creative', true, 'crimson', 'ribbon', 'caps', 'fill', 'zebra', 'bar'),
  T('creative-signal', 'Signal', 'creative', true, 'navy', 'wave', 'caps', 'dark', 'lines', 'bar', 'signal'),
];

/** How issued documents from before templates existed always looked. */
export const LEGACY_TEMPLATE_ID = 'classic';
export const DEFAULT_TEMPLATE_ID = 'classic';

const BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]));

export const getTemplate = (id: string | null | undefined): DocTemplate => BY_ID.get(id ?? '') ?? BY_ID.get(DEFAULT_TEMPLATE_ID)!;
export const isTemplateId = (id: string | null | undefined): boolean => !!id && BY_ID.has(id);
export const templatesIn = (c: TemplateCategory) => TEMPLATES.filter((t) => t.category === c);
export const FREE_TEMPLATES = TEMPLATES.filter((t) => !t.pro);

export const accentHex = (id: AccentId): string => DOCUMENT_ACCENTS.find((a) => a.id === id)!.hex;

/**
 * The look a document prints with. Drafts follow the workspace default until a template is
 * chosen for them; issued documents keep what was frozen at issue (older ones: Classic).
 */
export function resolveLook(
  doc: { status: string; template_id: string | null; accent_color: string | null },
  defaults: { templateId?: string | null; accent?: string | null } = {},
): { template: DocTemplate; accent: string } {
  const draft = doc.status === 'draft';
  const id = doc.template_id ?? (draft ? defaults.templateId : LEGACY_TEMPLATE_ID);
  const template = getTemplate(id);
  const chosen = doc.accent_color ?? (draft && !doc.template_id ? defaults.accent : null);
  return { template, accent: isHexColor(chosen) ? chosen : accentHex(template.accent) };
}

/**
 * Whether the current plan may use a look. Free: free templates in their own colour.
 * Documents already issued with a Pro look stay as they are (existing records never lock).
 */
export function canUseLook(template: DocTemplate, accent: string, pro: boolean): boolean {
  if (pro) return true;
  return !template.pro && accent.toUpperCase() === accentHex(template.accent).toUpperCase();
}
