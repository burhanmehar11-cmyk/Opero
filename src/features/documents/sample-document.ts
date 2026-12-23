import { calculateTotals } from '@/lib/money';

import type { BusinessSnapshot, CustomerSnapshot, DocumentDetail } from './repo';

/**
 * A clearly fictional invoice used only to preview templates (template picker and gallery).
 * Never saved. The customer and lines are examples; the business is the user's own if set up.
 */
export function sampleDocument(opts: { currency: string; today: string; paid?: boolean }): DocumentDetail {
  const now = `${opts.today}T09:00:00.000Z`;
  const lines = [
    { description: 'Website design — home and 4 pages', quantity_milli: 1000, unit_price_minor: 120000, tax_rate_bp: 0 },
    { description: 'Logo refresh', quantity_milli: 1000, unit_price_minor: 45000, tax_rate_bp: 0 },
    { description: 'Copywriting (hours)', quantity_milli: 6000, unit_price_minor: 4500, tax_rate_bp: 0 },
  ];
  const totals = calculateTotals({ lines: lines.map((l) => ({ quantityMilli: l.quantity_milli, unitPriceMinor: l.unit_price_minor, taxRateBp: l.tax_rate_bp })), discountType: 'none', discountValue: 0 });
  const paid = opts.paid ? totals.total : 0;
  return {
    id: 'sample', workspace_id: 'sample', type: 'invoice', number: 'INV-0042', status: opts.paid ? 'issued' : 'issued',
    customer_id: null, currency: opts.currency, title: null, issue_date: opts.today, due_date: opts.today,
    discount_type: 'none', discount_value: 0, notes: 'Payment within 14 days. Thank you for your business.',
    payment_instructions: null, payment_link: null, deposit_type: 'none', deposit_value: 0, deposit_minor: 0,
    recurring_id: null, recurring_run_on: null, business_snapshot: null, customer_snapshot: null,
    subtotal_minor: totals.subtotal, discount_minor: totals.discount, tax_minor: totals.tax, total_minor: totals.total,
    source_quote_id: null, issued_at: now, sent_at: null, decided_at: null, voided_at: null, void_reason: null,
    version: 1, created_at: now, updated_at: now,
    template_id: null, accent_color: null, show_paid_stamp: 1, signature_id: null, client_signature: null,
    client_signed_name: null, client_signed_at: null, head_note: null, foot_note: null, private_note: null, custom_fields: null,
    po_number: null, shipping_minor: 0, language: null, font_size: 'm',
    customer_name: 'Example Client Ltd', paid_minor: paid,
    items: lines.map((l, i) => ({ ...l, id: `s${i}`, workspace_id: 'sample', document_id: 'sample', position: i, cost_minor: null, unit: null, discount_type: 'none' as const, discount_value: 0, created_at: now, updated_at: now })),
    payments: [], invoice_id: null, source_quote_number: null,
  };
}

export const SAMPLE_CUSTOMER: CustomerSnapshot = {
  name: 'Example Client Ltd', company: null, email: 'accounts@example.com', phone: null, address: '12 Sample Street\nExample City', tax_id: null,
} as CustomerSnapshot;

export function sampleBusiness(name: string | null | undefined, owner?: string | null): BusinessSnapshot {
  return { name: name?.trim() || 'Your Business', owner_name: owner ?? null, email: null, phone: null, address: null, tax_id: null, logo_uri: null, footer: null };
}
