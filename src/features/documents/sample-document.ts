import { addDaysLocal, type LocalDate } from '@/lib/dates';
import { calculateTotals } from '@/lib/money';

import { measuredQuantity, measuredUnit, type Measure } from './measure';
import type { BusinessSnapshot, CustomerSnapshot, DocumentDetail, DocumentType } from './repo';
import { specsJson, type SpecSection } from './specs';

/** One line of an example document. A measure works out the quantity and unit. */
export interface SampleLine {
  description: string;
  quantity_milli?: number;
  unit_price_minor: number;
  unit?: string | null;
  section?: string | null;
  measure?: Measure;
}

export interface SampleOptions {
  type: DocumentType;
  number: string;
  currency: string;
  today: string;
  lines: SampleLine[];
  customerName?: string;
  notes?: string | null;
  specs?: SpecSection[];
  tableStyle?: 'full' | 'simple';
  sectionSubtotals?: boolean;
  signLines?: boolean;
  paid?: boolean;
  /** Days until the due / valid-until date. */
  validDays?: number;
}

/**
 * A clearly fictional document used only for previews (template picker, gallery, first-run
 * tour). Never saved. The customer and lines are examples; the business is the user's own.
 */
export function buildSampleDocument(o: SampleOptions): DocumentDetail {
  const now = `${o.today}T09:00:00.000Z`;
  const lines = o.lines.map((l) => ({
    description: l.description,
    quantity_milli: l.measure ? measuredQuantity(l.measure) : l.quantity_milli ?? 1000,
    unit_price_minor: l.unit_price_minor,
    unit: l.measure ? measuredUnit(l.measure) : l.unit ?? null,
    section: l.section ?? null,
    measure: l.measure ?? null,
  }));
  const totals = calculateTotals({ lines: lines.map((l) => ({ quantityMilli: l.quantity_milli, unitPriceMinor: l.unit_price_minor, taxRateBp: 0 })), discountType: 'none', discountValue: 0 });
  const customerName = o.customerName ?? SAMPLE_CUSTOMER.name;
  return {
    id: 'sample', workspace_id: 'sample', type: o.type, number: o.number, status: 'issued',
    customer_id: null, currency: o.currency, title: null, issue_date: o.today, due_date: o.validDays ? addDaysLocal(o.today as LocalDate, o.validDays) : o.today,
    discount_type: 'none', discount_value: 0, notes: o.notes ?? null,
    payment_instructions: null, payment_link: null, deposit_type: 'none', deposit_value: 0, deposit_minor: 0,
    recurring_id: null, recurring_run_on: null, business_snapshot: null, customer_snapshot: null,
    subtotal_minor: totals.subtotal, discount_minor: totals.discount, tax_minor: totals.tax, total_minor: totals.total,
    source_quote_id: null, issued_at: now, sent_at: null, decided_at: null, voided_at: null, void_reason: null,
    version: 1, created_at: now, updated_at: now,
    template_id: null, accent_color: null, show_paid_stamp: 1, signature_id: null, client_signature: null,
    client_signed_name: null, client_signed_at: null, head_note: null, foot_note: null, private_note: null, custom_fields: null,
    po_number: null, shipping_minor: 0, language: null, font_size: 'm',
    specs: specsJson(o.specs ?? []), table_style: o.tableStyle ?? 'full', section_subtotals: o.sectionSubtotals ? 1 : 0, sign_lines: o.signLines ? 1 : 0,
    customer_name: customerName, paid_minor: o.paid ? totals.total : 0,
    items: lines.map((l, i) => ({
      id: `s${i}`, workspace_id: 'sample', document_id: 'sample', position: i,
      description: l.description, quantity_milli: l.quantity_milli, unit_price_minor: l.unit_price_minor, tax_rate_bp: 0,
      cost_minor: null, unit: l.unit, discount_type: 'none' as const, discount_value: 0, section: l.section,
      measure_unit: l.measure?.unit ?? null, measure_count_milli: l.measure?.countMilli ?? null,
      measure_width_milli: l.measure?.widthMilli ?? null, measure_height_milli: l.measure?.heightMilli ?? null,
      created_at: now, updated_at: now,
    })),
    payments: [], invoice_id: null, source_quote_number: null,
  };
}

/** The example invoice used to preview templates. */
export function sampleDocument(opts: { currency: string; today: string; paid?: boolean }): DocumentDetail {
  return buildSampleDocument({
    type: 'invoice', number: 'INV-0042', currency: opts.currency, today: opts.today, paid: opts.paid,
    notes: 'Payment within 14 days. Thank you for your business.',
    lines: [
      { description: 'Website design — home and 4 pages', unit_price_minor: 120000 },
      { description: 'Logo refresh', unit_price_minor: 45000 },
      { description: 'Copywriting (hours)', quantity_milli: 6000, unit_price_minor: 4500 },
    ],
  });
}

export const SAMPLE_CUSTOMER: CustomerSnapshot = {
  name: 'Example Client Ltd', company: null, email: 'accounts@example.com', phone: null, address: '12 Sample Street\nExample City', tax_id: null,
} as CustomerSnapshot;

export function sampleBusiness(name: string | null | undefined, owner?: string | null): BusinessSnapshot {
  return { name: name?.trim() || 'Your Business', owner_name: owner ?? null, email: null, phone: null, address: null, tax_id: null, logo_uri: null, footer: null };
}
