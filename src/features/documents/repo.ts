import { z } from 'zod';

import { emitChange } from '@/db/events';
import type { Db, SqlValue } from '@/db/types';
import { logActivity } from '@/features/activity/repo';
import type { Customer } from '@/features/customers/repo';
import type { Workspace } from '@/features/workspace/repo';
import { addDaysLocal, isValidLocalDate, nowIso, toLocalDate, type LocalDate } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import { calculateTotals, depositAmount, formatMoney, isCurrencyCode, type CalcLine, type DiscountType } from '@/lib/money';
import { optionalHttpsUrl, optionalText, parseInput } from '@/lib/validation';
import { parseStrokes } from '@/features/signatures/art';
import { isHexColor } from '@/theme/document-colors';

import { lineMeasure, measuredQuantity, measuredUnit, MEASURE_UNITS } from './measure';
import { specSectionsSchema, specsJson } from './specs';
import { DEFAULT_TEMPLATE_ID, isTemplateId } from './templates';

export type DocumentType = 'quote' | 'invoice';
export type DocumentStatus = 'draft' | 'issued' | 'sent' | 'accepted' | 'declined' | 'void';

export interface DocumentRow {
  id: string;
  workspace_id: string;
  type: DocumentType;
  number: string | null;
  status: DocumentStatus;
  customer_id: string | null;
  currency: string;
  title: string | null;
  issue_date: LocalDate;
  due_date: LocalDate | null;
  discount_type: DiscountType;
  discount_value: number;
  notes: string | null;
  payment_instructions: string | null;
  payment_link: string | null;
  /** Deposit requested up front: 'percent' (basis points of the total) or a fixed 'amount'. */
  deposit_type: DiscountType;
  deposit_value: number;
  deposit_minor: number;
  recurring_id: string | null;
  recurring_run_on: LocalDate | null;
  business_snapshot: string | null;
  customer_snapshot: string | null;
  subtotal_minor: number;
  discount_minor: number;
  tax_minor: number;
  total_minor: number;
  source_quote_id: string | null;
  issued_at: string | null;
  sent_at: string | null;
  decided_at: string | null;
  voided_at: string | null;
  void_reason: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  /** Presentation (migration 5, D-047). Null template/accent = the workspace default. */
  template_id: string | null;
  accent_color: string | null;
  show_paid_stamp: 0 | 1;
  signature_id: string | null;
  /** Client's drawn signature (JSON strokes), who signed and when (UTC ISO). */
  client_signature: string | null;
  client_signed_name: string | null;
  client_signed_at: string | null;
  head_note: string | null;
  foot_note: string | null;
  /** Never printed, sent or exported. */
  private_note: string | null;
  /** JSON array of {label, value}, printed on the PDF. */
  custom_fields: string | null;
  po_number: string | null;
  /** Untaxed shipping / delivery charge (minor units). */
  shipping_minor: number;
  /** PDF label language; null = English. */
  language: DocumentLanguage | null;
  font_size: 's' | 'm' | 'l';
  /** Migration 6 (D-050). JSON SpecSection[]: specification sections printed before the prices. */
  specs: string | null;
  /** 'simple' prints description and amount only, with each line's working under it. */
  table_style: 'full' | 'simple';
  section_subtotals: 0 | 1;
  /** "Prepared by" and "Client acceptance" lines at the end. */
  sign_lines: 0 | 1;
}

export const DOCUMENT_LANGUAGES = ['en', 'de', 'es', 'fr', 'it', 'pt', 'nl', 'id'] as const;
export type DocumentLanguage = (typeof DOCUMENT_LANGUAGES)[number];

export interface DocumentItem {
  id: string;
  workspace_id: string;
  document_id: string;
  position: number;
  description: string;
  quantity_milli: number;
  unit_price_minor: number;
  tax_rate_bp: number;
  /** What one unit costs you (private). Null when not entered. */
  cost_minor: number | null;
  unit: string | null;
  discount_type: DiscountType;
  discount_value: number;
  /** Heading the line prints under; consecutive lines with the same name form a section. */
  section: string | null;
  /** Size the quantity was worked out from (pieces × width × height); all null otherwise. */
  measure_unit: string | null;
  measure_count_milli: number | null;
  measure_width_milli: number | null;
  measure_height_milli: number | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentRecord {
  id: string;
  workspace_id: string;
  document_id: string;
  amount_minor: number;
  paid_on: LocalDate;
  method: string | null;
  reference: string | null;
  /** 'reversal' rows offset an earlier payment (reverses_id); amounts are always positive. */
  kind: 'payment' | 'reversal';
  reverses_id: string | null;
  reason: string | null;
  created_at: string;
}

export interface BusinessSnapshot {
  name: string;
  owner_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  tax_id: string | null;
  logo_uri: string | null;
  footer: string | null;
  website?: string | null;
  tax_label?: string | null;
  license_number?: string | null;
}

export interface CustomerSnapshot {
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  shipping_address?: string | null;
  tax_id?: string | null;
}

export interface DocumentListItem extends DocumentRow {
  customer_name: string | null;
  paid_minor: number;
}

export interface DocumentDetail extends DocumentListItem {
  items: DocumentItem[];
  payments: PaymentRecord[];
  invoice_id: string | null; // for quotes: the invoice created from it
  source_quote_number: string | null;
}

// ---------------------------------------------------------------------------
// Derived state (pure — no stored "overdue" or "paid" flags)
// ---------------------------------------------------------------------------

export type DisplayStatus =
  | 'draft' | 'issued' | 'sent' | 'accepted' | 'declined' | 'expired' | 'void'
  | 'overdue' | 'partially_paid' | 'paid';

export interface DerivedState {
  balance: number;
  paid: number;
  isOverdue: boolean;
  isExpired: boolean;
  isOpen: boolean; // invoice still awaiting payment
  /** Part of the requested deposit not yet paid (invoices); 0 when no deposit is due. */
  depositDue: number;
  displayStatus: DisplayStatus;
}

export function deriveState(doc: Pick<DocumentRow, 'type' | 'status' | 'total_minor' | 'due_date'> & { paid_minor: number; deposit_minor?: number }, today: LocalDate): DerivedState {
  const paid = doc.paid_minor;
  const balance = doc.total_minor - paid;
  const live = doc.status === 'issued' || doc.status === 'sent';
  if (doc.type === 'invoice') {
    const isOpen = live && balance > 0;
    const isOverdue = isOpen && !!doc.due_date && doc.due_date < today;
    let displayStatus: DisplayStatus = doc.status;
    if (doc.status === 'void') displayStatus = 'void';
    else if (live && balance <= 0) displayStatus = 'paid';
    else if (isOverdue) displayStatus = 'overdue';
    else if (live && paid > 0) displayStatus = 'partially_paid';
    const depositDue = isOpen ? Math.min(Math.max((doc.deposit_minor ?? 0) - paid, 0), balance) : 0;
    return { balance, paid, isOverdue, isExpired: false, isOpen, depositDue, displayStatus };
  }
  const isExpired = live && !!doc.due_date && doc.due_date < today;
  return { balance, paid, isOverdue: false, isExpired, isOpen: false, depositDue: 0, displayStatus: isExpired ? 'expired' : doc.status };
}

export const STATUS_LABEL: Record<DisplayStatus, string> = {
  draft: 'Draft', issued: 'Issued', sent: 'Sent', accepted: 'Accepted', declined: 'Declined',
  expired: 'Expired', void: 'Void', overdue: 'Overdue', partially_paid: 'Part paid', paid: 'Paid',
};

export const typeLabel = (t: DocumentType) => (t === 'quote' ? 'Quote' : 'Invoice');

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

const LIST_SELECT = `
  SELECT d.*, c.name AS customer_name,
    COALESCE((SELECT SUM(CASE p.kind WHEN 'reversal' THEN -p.amount_minor ELSE p.amount_minor END) FROM payment_records p WHERE p.document_id = d.id), 0) AS paid_minor
  FROM documents d LEFT JOIN customers c ON c.id = d.customer_id`;

export type DocumentFilter = 'all' | 'draft' | 'open' | 'overdue' | 'paid' | 'accepted' | 'closed' | 'partial' | 'expired';

export function matchesFilter(d: DocumentListItem, filter: DocumentFilter, today: LocalDate): boolean {
  const s = deriveState(d, today);
  switch (filter) {
    case 'all': return true;
    case 'draft': return d.status === 'draft';
    case 'open': return d.type === 'invoice' ? s.isOpen : (d.status === 'issued' || d.status === 'sent') && !s.isExpired;
    case 'overdue': return s.isOverdue;
    case 'paid': return s.displayStatus === 'paid';
    case 'partial': return s.displayStatus === 'partially_paid';
    case 'expired': return s.isExpired;
    case 'accepted': return d.status === 'accepted';
    case 'closed': return ['void', 'declined', 'paid', 'expired', 'accepted'].includes(s.displayStatus);
  }
}

export async function listDocuments(
  db: Db,
  workspaceId: string,
  opts: { type?: DocumentType; customerId?: string; filter?: DocumentFilter; today: LocalDate; limit?: number },
): Promise<DocumentListItem[]> {
  const params: SqlValue[] = [workspaceId];
  let where = 'd.workspace_id = ?';
  if (opts.type) {
    where += ' AND d.type = ?';
    params.push(opts.type);
  }
  if (opts.customerId) {
    where += ' AND d.customer_id = ?';
    params.push(opts.customerId);
  }
  const rows = await db.all<DocumentListItem>(
    `${LIST_SELECT} WHERE ${where} ORDER BY CASE d.status WHEN 'draft' THEN 0 ELSE 1 END, d.issue_date DESC, d.created_at DESC`,
    params,
  );
  const filter = opts.filter ?? 'all';
  const filtered = rows.filter((r) => matchesFilter(r, filter, opts.today));
  return opts.limit ? filtered.slice(0, opts.limit) : filtered;
}

export async function getDocument(db: Db, id: string): Promise<DocumentDetail | null> {
  const doc = await db.get<DocumentListItem>(`${LIST_SELECT} WHERE d.id = ?`, [id]);
  if (!doc) return null;
  const [items, payments, invoice, source] = await Promise.all([
    db.all<DocumentItem>('SELECT * FROM document_items WHERE document_id = ? ORDER BY position, created_at', [id]),
    db.all<PaymentRecord>('SELECT * FROM payment_records WHERE document_id = ? ORDER BY paid_on, created_at', [id]),
    db.get<{ id: string }>('SELECT id FROM documents WHERE source_quote_id = ?', [id]),
    doc.source_quote_id ? db.get<{ number: string | null }>('SELECT number FROM documents WHERE id = ?', [doc.source_quote_id]) : null,
  ]);
  return { ...doc, items, payments, invoice_id: invoice?.id ?? null, source_quote_number: source?.number ?? null };
}

async function requireDoc(db: Db, workspaceId: string, id: string): Promise<DocumentRow> {
  const d = await db.get<DocumentRow>('SELECT * FROM documents WHERE id = ? AND workspace_id = ?', [id, workspaceId]);
  if (!d) throw new AppError('not_found', 'Document not found');
  return d;
}

async function requireDraft(db: Db, workspaceId: string, id: string): Promise<DocumentRow> {
  const d = await requireDoc(db, workspaceId, id);
  if (d.status !== 'draft') {
    throw new AppError('conflict', `${typeLabel(d.type)} ${d.number} has been issued and can no longer be edited. Duplicate it or void and reissue instead.`);
  }
  return d;
}

/** A stored line as input for a new draft (duplicate, convert, recurring). */
export function lineInput(i: DocumentItem): ItemInput {
  return {
    description: i.description, quantity_milli: i.quantity_milli, unit_price_minor: i.unit_price_minor, tax_rate_bp: i.tax_rate_bp,
    cost_minor: i.cost_minor, unit: i.unit, discount_type: i.discount_type, discount_value: i.discount_value,
    section: i.section ?? null, measure_unit: (lineMeasure(i)?.unit ?? null), measure_count_milli: i.measure_count_milli ?? null,
    measure_width_milli: i.measure_width_milli ?? null, measure_height_milli: i.measure_height_milli ?? null,
  };
}

/** A stored line as the totals maths sees it. */
export function calcLine(i: Pick<DocumentItem, 'quantity_milli' | 'unit_price_minor' | 'tax_rate_bp' | 'discount_type' | 'discount_value'>): CalcLine {
  return { quantityMilli: i.quantity_milli, unitPriceMinor: i.unit_price_minor, taxRateBp: i.tax_rate_bp, discountType: i.discount_type ?? 'none', discountValue: i.discount_value ?? 0 };
}

/** Recomputes cached totals from items. Only ever called for drafts. */
async function recalc(db: Db, id: string): Promise<void> {
  const d = await db.get<DocumentRow>('SELECT * FROM documents WHERE id = ?', [id]);
  if (!d) return;
  const items = await db.all<DocumentItem>('SELECT * FROM document_items WHERE document_id = ?', [id]);
  const t = calculateTotals({
    lines: items.map(calcLine),
    discountType: d.discount_type,
    discountValue: d.discount_value,
    shippingMinor: d.shipping_minor,
  });
  await db.run(
    'UPDATE documents SET subtotal_minor = ?, discount_minor = ?, tax_minor = ?, total_minor = ?, deposit_minor = ?, updated_at = ? WHERE id = ?',
    [t.subtotal, t.discount, t.tax, t.total, depositAmount(t.total, d.deposit_type, d.deposit_value), nowIso(), id],
  );
}

// ---------------------------------------------------------------------------
// Drafts
// ---------------------------------------------------------------------------

export const itemInputSchema = z
  .object({
    description: z.string().trim().min(1, 'Describe the item').max(500),
    quantity_milli: z.number().int().positive('Quantity must be more than zero').max(1_000_000_000),
    unit_price_minor: z.number().int().min(0, 'Price cannot be negative').max(1_000_000_000_000),
    tax_rate_bp: z.number().int().min(0).max(10000).optional(),
    /** Your cost per unit; private, never printed. Null/omitted = not entered. */
    cost_minor: z.number().int().min(0, 'Cost cannot be negative').max(1_000_000_000_000).nullable().optional(),
    unit: optionalText(20),
    discount_type: z.enum(['none', 'percent', 'amount']).optional(),
    /** Basis points for percent, minor units for amount. */
    discount_value: z.number().int().min(0).max(1_000_000_000_000).optional(),
    /** Section heading; omitted keeps the current one, null clears it. */
    section: optionalText(60),
    /** Size-based quantity. When set, quantity and unit are worked out from it. Null clears it. */
    measure_unit: z.enum(MEASURE_UNITS).nullable().optional(),
    measure_count_milli: z.number().int().positive('Enter how many pieces').max(1_000_000_000).nullable().optional(),
    measure_width_milli: z.number().int().positive('Enter the size').max(1_000_000_000).nullable().optional(),
    measure_height_milli: z.number().int().positive('Enter the size').max(1_000_000_000).nullable().optional(),
  })
  .strict()
  .refine((v) => v.discount_type !== 'percent' || (v.discount_value ?? 0) <= 10000, { message: 'Discount cannot exceed 100%', path: ['discount_value'] })
  .refine((v) => !v.measure_unit || (!!v.measure_count_milli && !!v.measure_width_milli), { message: 'Enter the pieces and the size', path: ['measure_width_milli'] });
export type ItemInput = z.input<typeof itemInputSchema>;
type ParsedItem = z.output<typeof itemInputSchema>;

/** Final stored columns for a line: a measurement decides the quantity and the unit. */
function itemColumns(v: ParsedItem, current?: DocumentItem) {
  const keep = v.measure_unit === undefined && current;
  const m = keep
    ? lineMeasure(current)
    : v.measure_unit ? { unit: v.measure_unit, countMilli: v.measure_count_milli!, widthMilli: v.measure_width_milli!, heightMilli: v.measure_height_milli ?? null } : null;
  let quantity = v.quantity_milli;
  let unit = v.unit === undefined ? current?.unit ?? null : v.unit;
  if (m) {
    quantity = measuredQuantity(m);
    if (quantity <= 0) throw new AppError('validation', 'That size is too small', { field: 'measure_width_milli' });
    if (quantity > 1_000_000_000) throw new AppError('validation', 'That size is too large', { field: 'measure_width_milli' });
    unit = measuredUnit(m);
  }
  return {
    quantity_milli: quantity,
    unit,
    section: v.section === undefined ? current?.section ?? null : v.section,
    measure_unit: m?.unit ?? null,
    measure_count_milli: m?.countMilli ?? null,
    measure_width_milli: m?.widthMilli ?? null,
    measure_height_milli: m?.heightMilli ?? null,
  };
}

const INSERT_ITEM = `INSERT INTO document_items (id, workspace_id, document_id, position, description, quantity_milli, unit_price_minor, tax_rate_bp, cost_minor, unit, discount_type, discount_value,
  section, measure_unit, measure_count_milli, measure_width_milli, measure_height_milli, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

function insertItemValues(id: string, workspaceId: string, documentId: string, position: number, v: ParsedItem, defaultTaxBp: number, now: string): SqlValue[] {
  const c = itemColumns(v);
  return [id, workspaceId, documentId, position, v.description, c.quantity_milli, v.unit_price_minor, v.tax_rate_bp ?? defaultTaxBp, v.cost_minor ?? null, c.unit,
    v.discount_type ?? 'none', v.discount_type && v.discount_type !== 'none' ? v.discount_value ?? 0 : 0,
    c.section, c.measure_unit, c.measure_count_milli, c.measure_width_milli, c.measure_height_milli, now, now];
}

export interface CreateDraftInput {
  type: DocumentType;
  customerId?: string | null;
  currency?: string;
  title?: string | null;
  items?: ItemInput[];
  issueDate?: LocalDate;
}

export async function createDraft(db: Db, ws: Workspace, input: CreateDraftInput, opts: { id?: string; today: LocalDate }): Promise<string> {
  const id = opts.id ?? newId();
  const currency = input.currency ?? ws.currency;
  if (!isCurrencyCode(currency)) throw new AppError('validation', 'Invalid currency');
  const issueDate = input.issueDate ?? opts.today;
  const dueDate = addDaysLocal(issueDate, input.type === 'invoice' ? ws.payment_terms_days : ws.quote_validity_days);
  const items = (input.items ?? []).map((i) => parseInput(itemInputSchema, i));
  const now = nowIso();
  await db.transaction(async (tx) => {
    if (input.customerId) {
      const c = await tx.get('SELECT id FROM customers WHERE id = ? AND workspace_id = ?', [input.customerId, ws.id]);
      if (!c) throw new AppError('validation', 'Customer not found');
    }
    // New drafts are signed with the default signature, if one is saved.
    const sig = await tx.get<{ id: string }>('SELECT id FROM signatures WHERE workspace_id = ? AND is_default = 1 LIMIT 1', [ws.id]);
    await tx.run(
      `INSERT INTO documents (id, workspace_id, type, status, customer_id, currency, title, issue_date, due_date, payment_instructions, payment_link, signature_id, created_at, updated_at)
       VALUES (?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, ws.id, input.type, input.customerId ?? null, currency, input.title?.trim() || null, issueDate, dueDate, input.type === 'invoice' ? ws.payment_instructions : null, ws.payment_link ?? null, sig?.id ?? null, now, now],
    );
    let pos = 0;
    for (const it of items) await tx.run(INSERT_ITEM, insertItemValues(newId(), ws.id, id, pos++, it, ws.default_tax_rate_bp, now));
    // The workspace's default document language (a setting; English when unset).
    const lang = await tx.get<{ value: string }>("SELECT value FROM app_settings WHERE key = 'documentLanguage'");
    try {
      const l: unknown = lang ? JSON.parse(lang.value) : null;
      if (typeof l === 'string' && l !== 'en' && (DOCUMENT_LANGUAGES as readonly string[]).includes(l)) await tx.run('UPDATE documents SET language = ? WHERE id = ?', [l, id]);
    } catch {
      // ignore a corrupt setting
    }
    await recalc(tx, id);
    await logActivity(tx, {
      workspaceId: ws.id, entityType: 'document', entityId: id, customerId: input.customerId,
      kind: 'document.created', summary: `Draft ${input.type} created`,
    });
  });
  emitChange('documents', 'document_items', 'activity_events');
  return id;
}

export const draftPatchSchema = z
  .object({
    customer_id: z.string().nullable().optional(),
    currency: z.string().refine(isCurrencyCode, 'Invalid currency').optional(),
    title: optionalText(200),
    issue_date: z.string().refine(isValidLocalDate, 'Invalid issue date').optional(),
    due_date: z.string().refine(isValidLocalDate, 'Invalid due date').nullable().optional(),
    discount_type: z.enum(['none', 'percent', 'amount']).optional(),
    discount_value: z.number().int().min(0).optional(),
    notes: optionalText(4000),
    payment_instructions: optionalText(2000),
    payment_link: optionalHttpsUrl,
    deposit_type: z.enum(['none', 'percent', 'amount']).optional(),
    deposit_value: z.number().int().min(0).optional(),
    po_number: optionalText(60),
    shipping_minor: z.number().int().min(0, 'Shipping cannot be negative').max(1_000_000_000_000).optional(),
  })
  .strict();
export type DraftPatch = z.input<typeof draftPatchSchema>;

export async function updateDraft(db: Db, workspaceId: string, id: string, patch: DraftPatch): Promise<void> {
  const v = parseInput(draftPatchSchema, patch);
  await db.transaction(async (tx) => {
    const d = await requireDraft(tx, workspaceId, id);
    if (v.customer_id) {
      const c = await tx.get('SELECT id FROM customers WHERE id = ? AND workspace_id = ?', [v.customer_id, workspaceId]);
      if (!c) throw new AppError('validation', 'Customer not found');
    }
    const next = { ...d, ...Object.fromEntries(Object.entries(v).filter(([, val]) => val !== undefined)) } as DocumentRow;
    if (next.discount_type === 'percent' && next.discount_value > 10000) throw new AppError('validation', 'Discount cannot exceed 100%');
    if (next.deposit_type === 'percent' && next.deposit_value > 10000) throw new AppError('validation', 'Deposit cannot exceed 100%');
    if (next.due_date && next.due_date < next.issue_date) throw new AppError('validation', 'Due date cannot be before the issue date');
    await tx.run(
      `UPDATE documents SET customer_id = ?, currency = ?, title = ?, issue_date = ?, due_date = ?, discount_type = ?, discount_value = ?,
         notes = ?, payment_instructions = ?, payment_link = ?, deposit_type = ?, deposit_value = ?, po_number = ?, shipping_minor = ?, updated_at = ? WHERE id = ?`,
      [next.customer_id, next.currency, next.title, next.issue_date, next.due_date, next.discount_type,
        next.discount_type === 'none' ? 0 : next.discount_value, next.notes, next.payment_instructions, next.payment_link,
        next.deposit_type, next.deposit_type === 'none' ? 0 : next.deposit_value, next.po_number, next.shipping_minor, nowIso(), id],
    );
    await recalc(tx, id);
  });
  emitChange('documents');
}

export async function addItem(db: Db, workspaceId: string, documentId: string, input: ItemInput, defaultTaxBp = 0): Promise<string> {
  const v = parseInput(itemInputSchema, input);
  const id = newId();
  await db.transaction(async (tx) => {
    await requireDraft(tx, workspaceId, documentId);
    const max = await tx.get<{ m: number | null }>('SELECT MAX(position) AS m FROM document_items WHERE document_id = ?', [documentId]);
    const now = nowIso();
    await tx.run(INSERT_ITEM, insertItemValues(id, workspaceId, documentId, (max?.m ?? -1) + 1, v, defaultTaxBp, now));
    await recalc(tx, documentId);
  });
  emitChange('documents', 'document_items');
  return id;
}

export async function updateItem(db: Db, workspaceId: string, itemId: string, input: ItemInput): Promise<void> {
  const v = parseInput(itemInputSchema, input);
  await db.transaction(async (tx) => {
    const item = await tx.get<DocumentItem>('SELECT * FROM document_items WHERE id = ? AND workspace_id = ?', [itemId, workspaceId]);
    if (!item) throw new AppError('not_found', 'Line item not found');
    await requireDraft(tx, workspaceId, item.document_id);
    const c = itemColumns(v, item);
    await tx.run(
      `UPDATE document_items SET description = ?, quantity_milli = ?, unit_price_minor = ?, tax_rate_bp = ?, cost_minor = ?, unit = ?, discount_type = ?, discount_value = ?,
        section = ?, measure_unit = ?, measure_count_milli = ?, measure_width_milli = ?, measure_height_milli = ?, updated_at = ? WHERE id = ?`,
      [v.description, c.quantity_milli, v.unit_price_minor, v.tax_rate_bp ?? item.tax_rate_bp, v.cost_minor === undefined ? item.cost_minor : v.cost_minor,
        c.unit, v.discount_type ?? item.discount_type,
        (v.discount_type ?? item.discount_type) === 'none' ? 0 : v.discount_value ?? item.discount_value,
        c.section, c.measure_unit, c.measure_count_milli, c.measure_width_milli, c.measure_height_milli, nowIso(), itemId],
    );
    await recalc(tx, item.document_id);
  });
  emitChange('documents', 'document_items');
}

export async function removeItem(db: Db, workspaceId: string, itemId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const item = await tx.get<DocumentItem>('SELECT * FROM document_items WHERE id = ? AND workspace_id = ?', [itemId, workspaceId]);
    if (!item) return;
    await requireDraft(tx, workspaceId, item.document_id);
    await tx.run('DELETE FROM document_items WHERE id = ?', [itemId]);
    await recalc(tx, item.document_id);
  });
  emitChange('documents', 'document_items');
}

export async function moveItem(db: Db, workspaceId: string, itemId: string, direction: -1 | 1): Promise<void> {
  await db.transaction(async (tx) => {
    const item = await tx.get<DocumentItem>('SELECT * FROM document_items WHERE id = ? AND workspace_id = ?', [itemId, workspaceId]);
    if (!item) return;
    await requireDraft(tx, workspaceId, item.document_id);
    const items = await tx.all<DocumentItem>('SELECT * FROM document_items WHERE document_id = ? ORDER BY position, created_at', [item.document_id]);
    const idx = items.findIndex((i) => i.id === itemId);
    const swap = items[idx + direction];
    if (!swap) return;
    items[idx + direction] = item;
    items[idx] = swap;
    for (let i = 0; i < items.length; i++) await tx.run('UPDATE document_items SET position = ? WHERE id = ?', [i, items[i]!.id]);
  });
  emitChange('document_items');
}

export async function deleteDraft(db: Db, workspaceId: string, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    await requireDraft(tx, workspaceId, id);
    await tx.run('UPDATE tasks SET document_id = NULL WHERE document_id = ?', [id]);
    await tx.run('UPDATE expenses SET document_id = NULL WHERE document_id = ?', [id]);
    await tx.run('DELETE FROM documents WHERE id = ?', [id]);
  });
  emitChange('documents', 'document_items', 'tasks', 'expenses');
}

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

export function businessSnapshot(ws: Workspace): BusinessSnapshot {
  return {
    name: ws.name, owner_name: ws.owner_name, email: ws.email, phone: ws.phone, address: ws.address,
    tax_id: ws.tax_id, logo_uri: ws.logo_uri, footer: ws.document_footer,
    website: ws.website ?? null, tax_label: ws.tax_label ?? null, license_number: ws.license_number ?? null,
  };
}

export function customerSnapshot(c: Customer): CustomerSnapshot {
  return { name: c.name, company: c.company, email: c.email, phone: c.phone, address: c.address, shipping_address: c.shipping_address ?? null, tax_id: c.tax_id ?? null };
}

/**
 * Issues a draft: validates it, freezes totals and business/customer snapshots, and assigns
 * the next workspace-scoped number — all in one transaction so numbers are never skipped
 * or duplicated.
 */
export async function issueDocument(db: Db, ws: Workspace, id: string): Promise<string> {
  let number = '';
  let alreadyIssued = false;
  await db.transaction(async (tx) => {
    const current = await requireDoc(tx, ws.id, id);
    // Repeat requests (double tap, retry after a crash) return the existing number.
    if (current.status !== 'draft' && current.status !== 'void' && current.number) {
      number = current.number;
      alreadyIssued = true;
      return;
    }
    const d = await requireDraft(tx, ws.id, id);
    if (!d.customer_id) throw new AppError('validation', `Choose a customer before issuing this ${d.type}.`);
    const items = await tx.all<DocumentItem>('SELECT * FROM document_items WHERE document_id = ?', [id]);
    if (!items.length) throw new AppError('validation', `Add at least one line item before issuing this ${d.type}.`);
    const customer = await tx.get<Customer>('SELECT * FROM customers WHERE id = ? AND workspace_id = ?', [d.customer_id, ws.id]);
    if (!customer) throw new AppError('validation', 'Customer not found');
    const freshWs = (await tx.get<Workspace>('SELECT * FROM workspaces WHERE id = ?', [ws.id])) ?? ws;
    await recalc(tx, id);
    const counter = await tx.get<{ prefix: string; next_number: number }>(
      'SELECT prefix, next_number FROM document_counters WHERE workspace_id = ? AND type = ?',
      [ws.id, d.type],
    );
    if (!counter) throw new AppError('conflict', 'Document numbering is not configured');
    let n = counter.next_number;
    // Skip any number already used (e.g. after a prefix change and restore).
    for (;;) {
      number = `${counter.prefix}${String(n).padStart(4, '0')}`;
      const taken = await tx.get('SELECT 1 FROM documents WHERE workspace_id = ? AND type = ? AND number = ?', [ws.id, d.type, number]);
      if (!taken) break;
      n++;
    }
    await tx.run('UPDATE document_counters SET next_number = ? WHERE workspace_id = ? AND type = ?', [n + 1, ws.id, d.type]);
    const now = nowIso();
    // The look freezes at issue: a later change of default template never restyles it.
    const look = await defaultLook(tx);
    await tx.run(
      `UPDATE documents SET status = 'issued', number = ?, business_snapshot = ?, customer_snapshot = ?, issued_at = ?,
         template_id = COALESCE(template_id, ?), accent_color = CASE WHEN template_id IS NULL THEN COALESCE(accent_color, ?) ELSE accent_color END,
         version = version + 1, updated_at = ? WHERE id = ? AND status = 'draft'`,
      [number, JSON.stringify(businessSnapshot(freshWs)), JSON.stringify(customerSnapshot(customer)), now, look.templateId, look.accent, now, id],
    );
    const total = await tx.get<{ total_minor: number }>('SELECT total_minor FROM documents WHERE id = ?', [id]);
    // Usage ledger: counted once per document, in the business time zone's calendar month.
    await tx.run(
      "INSERT OR IGNORE INTO usage_events (id, workspace_id, kind, document_id, period_key, created_at) VALUES (?, ?, 'document_issued', ?, ?, ?)",
      [newId(), ws.id, id, periodKey(new Date(now), freshWs.timezone), now],
    );
    await logActivity(tx, {
      workspaceId: ws.id, entityType: 'document', entityId: id, customerId: d.customer_id, kind: 'document.issued',
      summary: `${typeLabel(d.type)} ${number} issued`, amountMinor: total?.total_minor ?? 0, currency: d.currency,
    });
  });
  if (!alreadyIssued) emitChange('documents', 'workspaces', 'activity_events');
  return number;
}

async function transition(db: Db, workspaceId: string, id: string, allowedFrom: DocumentStatus[], to: DocumentStatus, extra: { col?: 'sent_at' | 'decided_at'; kind: string; label: string }) {
  await db.transaction(async (tx) => {
    const d = await requireDoc(tx, workspaceId, id);
    if (!allowedFrom.includes(d.status)) {
      throw new AppError('conflict', `Can't mark a ${STATUS_LABEL[d.status as DisplayStatus].toLowerCase()} ${d.type} as ${to}.`);
    }
    const now = nowIso();
    await tx.run(
      `UPDATE documents SET status = ?, ${extra.col ? `${extra.col} = ?,` : ''} version = version + 1, updated_at = ? WHERE id = ?`,
      extra.col ? [to, now, now, id] : [to, now, id],
    );
    await logActivity(tx, { workspaceId, entityType: 'document', entityId: id, customerId: d.customer_id, kind: extra.kind, summary: `${typeLabel(d.type)} ${d.number} ${extra.label}`, amountMinor: d.total_minor, currency: d.currency });
  });
  emitChange('documents', 'activity_events');
}

/** "Sent" is a manual record: Opero never sends anything itself. */
export const markSent = (db: Db, workspaceId: string, id: string) =>
  transition(db, workspaceId, id, ['issued'], 'sent', { col: 'sent_at', kind: 'document.sent', label: 'marked as sent' });

export const markAccepted = async (db: Db, workspaceId: string, id: string) => {
  const d = await requireDoc(db, workspaceId, id);
  if (d.type !== 'quote') throw new AppError('validation', 'Only quotes can be accepted');
  return transition(db, workspaceId, id, ['issued', 'sent', 'declined'], 'accepted', { col: 'decided_at', kind: 'quote.accepted', label: 'accepted' });
};

export const markDeclined = async (db: Db, workspaceId: string, id: string) => {
  const d = await requireDoc(db, workspaceId, id);
  if (d.type !== 'quote') throw new AppError('validation', 'Only quotes can be declined');
  return transition(db, workspaceId, id, ['issued', 'sent', 'accepted'], 'declined', { col: 'decided_at', kind: 'quote.declined', label: 'declined' });
};

export async function voidDocument(db: Db, workspaceId: string, id: string, reason: string | null): Promise<void> {
  await db.transaction(async (tx) => {
    const d = await requireDoc(tx, workspaceId, id);
    if (d.status === 'draft') throw new AppError('conflict', 'Drafts can be deleted instead of voided');
    if (d.status === 'void') return;
    if ((await netPaid(tx, id)) !== 0) throw new AppError('conflict', 'Reverse the recorded payments before voiding this invoice.');
    if (d.type === 'quote') {
      const inv = await tx.get<{ status: string }>('SELECT status FROM documents WHERE source_quote_id = ?', [id]);
      if (inv && inv.status !== 'void') throw new AppError('conflict', 'This quote has been converted to an invoice. Void the invoice first.');
    }
    const now = nowIso();
    await tx.run(
      "UPDATE documents SET status = 'void', voided_at = ?, void_reason = ?, version = version + 1, updated_at = ? WHERE id = ?",
      [now, reason?.trim() || null, now, id],
    );
    await logActivity(tx, { workspaceId, entityType: 'document', entityId: id, customerId: d.customer_id, kind: 'document.voided', summary: `${typeLabel(d.type)} ${d.number} voided` });
  });
  emitChange('documents', 'activity_events');
}

/** Copies a document's content into a new draft (optionally as the other type). */
export async function duplicateDocument(db: Db, ws: Workspace, id: string, opts: { today: LocalDate; asType?: DocumentType }): Promise<string> {
  const src = await getDocument(db, id);
  if (!src || src.workspace_id !== ws.id) throw new AppError('not_found', 'Document not found');
  const customerActive = src.customer_id
    ? await db.get('SELECT id FROM customers WHERE id = ? AND archived_at IS NULL', [src.customer_id])
    : null;
  const newDoc = await createDraft(db, ws, {
    type: opts.asType ?? src.type,
    customerId: customerActive ? src.customer_id : null,
    currency: src.currency,
    title: src.title,
    items: src.items.map(lineInput),
  }, { today: opts.today });
  await updateDraft(db, ws.id, newDoc, { discount_type: src.discount_type, discount_value: src.discount_value, notes: src.notes, deposit_type: src.deposit_type, deposit_value: src.deposit_value });
  await copyLook(db, src.id, newDoc);
  return newDoc;
}

/** Carries template, colour, notes, custom fields and specifications to a copy (never the client signature or private note). */
export async function copyLook(db: Db, fromId: string, toId: string): Promise<void> {
  await db.run(
    `UPDATE documents SET (template_id, accent_color, show_paid_stamp, head_note, foot_note, custom_fields, po_number, shipping_minor, language, font_size,
         specs, table_style, section_subtotals, sign_lines) =
       (SELECT template_id, accent_color, show_paid_stamp, head_note, foot_note, custom_fields, po_number, shipping_minor, language, font_size,
         specs, table_style, section_subtotals, sign_lines FROM documents WHERE id = ?)
     WHERE id = ? AND status = 'draft'`,
    [fromId, toId],
  );
  await recalc(db, toId); // shipping is part of the total
}

async function defaultLook(db: Db): Promise<{ templateId: string; accent: string | null }> {
  const rows = await db.all<{ key: string; value: string }>("SELECT key, value FROM app_settings WHERE key IN ('documentTemplate', 'documentAccent')");
  const read = (k: string) => {
    try {
      const v: unknown = JSON.parse(rows.find((r) => r.key === k)?.value ?? 'null');
      return typeof v === 'string' ? v : null;
    } catch {
      return null;
    }
  };
  const t = read('documentTemplate');
  const a = read('documentAccent');
  return { templateId: isTemplateId(t) ? t! : DEFAULT_TEMPLATE_ID, accent: isHexColor(a) ? a : null };
}

export const documentLookSchema = z
  .object({
    template_id: z.string().refine(isTemplateId, 'Unknown template').nullable().optional(),
    accent_color: z.string().refine((v) => isHexColor(v), 'Invalid colour').nullable().optional(),
    show_paid_stamp: z.union([z.literal(0), z.literal(1)]).optional(),
    signature_id: z.string().nullable().optional(),
    head_note: z.string().max(2000).nullable().optional(),
    foot_note: z.string().max(2000).nullable().optional(),
    private_note: z.string().max(4000).nullable().optional(),
    custom_fields: z.array(z.object({ label: z.string().trim().min(1).max(40), value: z.string().trim().min(1).max(200) })).max(10).nullable().optional(),
    language: z.enum(DOCUMENT_LANGUAGES).nullable().optional(),
    font_size: z.enum(['s', 'm', 'l']).optional(),
    specs: specSectionsSchema.nullable().optional(),
    table_style: z.enum(['full', 'simple']).optional(),
    section_subtotals: z.union([z.literal(0), z.literal(1)]).optional(),
    sign_lines: z.union([z.literal(0), z.literal(1)]).optional(),
  })
  .strict();
export type DocumentLookPatch = z.input<typeof documentLookSchema>;

/** Fields that may still change after issue: they don't alter what was agreed or owed. */
const AFTER_ISSUE: ReadonlySet<string> = new Set(['show_paid_stamp', 'private_note']);

/**
 * Template, colour, signature, notes and custom fields. Drafts only, except the PAID stamp
 * toggle and the private note, which never change amounts or terms.
 */
export async function updateDocumentLook(db: Db, workspaceId: string, id: string, patch: DocumentLookPatch): Promise<void> {
  const v = parseInput(documentLookSchema, patch);
  const keys = Object.keys(v).filter((k) => v[k as keyof typeof v] !== undefined);
  if (!keys.length) return;
  await db.transaction(async (tx) => {
    const d = await tx.get<DocumentRow>('SELECT * FROM documents WHERE id = ? AND workspace_id = ?', [id, workspaceId]);
    if (!d) throw new AppError('not_found', 'Document not found');
    if (d.status !== 'draft' && keys.some((k) => !AFTER_ISSUE.has(k))) throw new AppError('conflict', 'Issued documents can’t be changed. Duplicate it to make a new version.');
    if (v.signature_id) {
      const s = await tx.get('SELECT id FROM signatures WHERE id = ? AND workspace_id = ?', [v.signature_id, workspaceId]);
      if (!s) throw new AppError('validation', 'Signature not found');
    }
    const text = (t: string | null | undefined) => (t == null ? null : t.trim() || null);
    const cols: Record<string, unknown> = {
      template_id: v.template_id,
      accent_color: v.accent_color === undefined ? undefined : v.accent_color?.toUpperCase() ?? null,
      show_paid_stamp: v.show_paid_stamp,
      signature_id: v.signature_id,
      head_note: v.head_note === undefined ? undefined : text(v.head_note),
      foot_note: v.foot_note === undefined ? undefined : text(v.foot_note),
      private_note: v.private_note === undefined ? undefined : text(v.private_note),
      custom_fields: v.custom_fields === undefined ? undefined : v.custom_fields?.length ? JSON.stringify(v.custom_fields) : null,
      language: v.language === 'en' ? null : v.language,
      font_size: v.font_size,
      specs: v.specs === undefined ? undefined : specsJson(v.specs),
      table_style: v.table_style,
      section_subtotals: v.section_subtotals,
      sign_lines: v.sign_lines,
    };
    const set = keys.map((k) => `${k} = ?`).join(', ');
    await tx.run(`UPDATE documents SET ${set}, updated_at = ? WHERE id = ?`, [...keys.map((k) => cols[k] as SqlValue), nowIso(), id]);
  });
  emitChange('documents');
}

/**
 * The client's signature, drawn on this phone. Allowed on drafts and on issued quotes and
 * invoices (a client signs what was agreed); never on void documents.
 */
export async function signByClient(db: Db, workspaceId: string, id: string, input: { strokes: string; name: string | null } | null): Promise<void> {
  await db.transaction(async (tx) => {
    const d = await tx.get<DocumentRow>('SELECT * FROM documents WHERE id = ? AND workspace_id = ?', [id, workspaceId]);
    if (!d) throw new AppError('not_found', 'Document not found');
    if (d.status === 'void') throw new AppError('conflict', 'Void documents can’t be signed.');
    if (input && !parseStrokes(input.strokes)) throw new AppError('validation', 'Ask your client to sign first');
    await tx.run('UPDATE documents SET client_signature = ?, client_signed_name = ?, client_signed_at = ?, updated_at = ? WHERE id = ?', [
      input?.strokes ?? null, input?.name?.trim() || null, input ? nowIso() : null, nowIso(), id,
    ]);
    await logActivity(tx, { workspaceId, entityType: 'document', entityId: id, customerId: d.customer_id, kind: input ? 'document.client_signed' : 'document.client_signature_removed', summary: input ? `Signed by ${input.name?.trim() || 'client'}` : 'Client signature removed' });
  });
  emitChange('documents', 'activity_events');
}

/**
 * Converts an issued/sent/accepted quote into a linked invoice draft. Each quote can be
 * converted once (enforced by a unique index); use duplicate for additional copies.
 */
export async function convertQuoteToInvoice(db: Db, ws: Workspace, quoteId: string, opts: { today: LocalDate }): Promise<string> {
  let invoiceId = newId();
  let existing = false;
  await db.transaction(async (tx) => {
    const q = await getDocument(tx, quoteId);
    if (!q || q.workspace_id !== ws.id) throw new AppError('not_found', 'Quote not found');
    if (q.type !== 'quote') throw new AppError('validation', 'Only quotes can be converted');
    // A repeat request reopens the invoice already created from this quote.
    if (q.invoice_id) {
      invoiceId = q.invoice_id;
      existing = true;
      return;
    }
    if (!['issued', 'sent', 'accepted'].includes(q.status)) throw new AppError('conflict', 'Issue the quote before converting it to an invoice.');
    await createDraft(tx, ws, {
      type: 'invoice',
      customerId: q.customer_id,
      currency: q.currency,
      title: q.title,
      items: q.items.map(lineInput),
    }, { id: invoiceId, today: opts.today });
    await tx.run(
      'UPDATE documents SET source_quote_id = ?, discount_type = ?, discount_value = ?, notes = ?, deposit_type = ?, deposit_value = ? WHERE id = ?',
      [quoteId, q.discount_type, q.discount_value, q.notes, q.deposit_type, q.deposit_value, invoiceId],
    );
    await copyLook(tx, quoteId, invoiceId);
    await recalc(tx, invoiceId);
    if (q.status !== 'accepted') {
      await tx.run("UPDATE documents SET status = 'accepted', decided_at = ?, version = version + 1, updated_at = ? WHERE id = ?", [nowIso(), nowIso(), quoteId]);
    }
    await logActivity(tx, { workspaceId: ws.id, entityType: 'document', entityId: invoiceId, customerId: q.customer_id, kind: 'quote.converted', summary: `Quote ${q.number} accepted · invoice drafted`, amountMinor: q.total_minor, currency: q.currency });
  });
  if (!existing) emitChange('documents', 'document_items', 'activity_events');
  return invoiceId;
}

// ---------------------------------------------------------------------------
// Payments (manual records only — Opero does not collect payments)
// ---------------------------------------------------------------------------

export const paymentInputSchema = z
  .object({
    amount_minor: z.number().int().positive('Enter an amount greater than zero'),
    paid_on: z.string().refine(isValidLocalDate, 'Invalid payment date'),
    method: optionalText(60),
    reference: optionalText(120),
  })
  .strict();
export type PaymentInput = z.input<typeof paymentInputSchema>;

async function netPaid(db: Db, documentId: string): Promise<number> {
  const r = await db.get<{ s: number | null }>(
    "SELECT SUM(CASE kind WHEN 'reversal' THEN -amount_minor ELSE amount_minor END) AS s FROM payment_records WHERE document_id = ?",
    [documentId],
  );
  return r?.s ?? 0;
}

/**
 * Records a payment received outside Opero. Pass a stable `id` (generated when the payment
 * sheet opens) so a second tap or a retry records the payment only once.
 */
export async function recordPayment(db: Db, workspaceId: string, documentId: string, input: PaymentInput, opts: { id?: string } = {}): Promise<string> {
  const v = parseInput(paymentInputSchema, input);
  const id = opts.id ?? newId();
  let duplicate = false;
  await db.transaction(async (tx) => {
    const existing = await tx.get<{ document_id: string }>('SELECT document_id FROM payment_records WHERE id = ?', [id]);
    if (existing) {
      if (existing.document_id !== documentId) throw new AppError('conflict', 'Payment id already used');
      duplicate = true;
      return;
    }
    const d = await requireDoc(tx, workspaceId, documentId);
    if (d.type !== 'invoice') throw new AppError('validation', 'Payments can only be recorded on invoices');
    if (d.status !== 'issued' && d.status !== 'sent') throw new AppError('conflict', 'Issue the invoice before recording a payment.');
    const balance = d.total_minor - (await netPaid(tx, documentId));
    if (v.amount_minor > balance) {
      throw new AppError('validation', `That's more than the balance due (${formatMoney(balance, d.currency)}). Record the exact amount owed.`, { balance, field: 'amount_minor' });
    }
    await tx.run(
      "INSERT INTO payment_records (id, workspace_id, document_id, amount_minor, paid_on, method, reference, kind, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'payment', ?)",
      [id, workspaceId, documentId, v.amount_minor, v.paid_on, v.method ?? null, v.reference ?? null, nowIso()],
    );
    const fully = v.amount_minor === balance;
    await logActivity(tx, {
      workspaceId, entityType: 'payment', entityId: documentId, customerId: d.customer_id, kind: fully ? 'invoice.paid' : 'invoice.payment',
      summary: fully ? `Payment received · ${d.number} paid` : `Payment received · ${d.number}`, amountMinor: v.amount_minor, currency: d.currency,
    });
  });
  if (!duplicate) emitChange('payment_records', 'documents', 'activity_events');
  return id;
}

/**
 * Corrects a mistaken payment by adding a linked reversal (the original stays in the audit
 * trail). A payment can be reversed once; a reason is required.
 */
export async function reversePayment(db: Db, workspaceId: string, paymentId: string, reason: string): Promise<string> {
  const why = reason.trim();
  if (!why) throw new AppError('validation', 'Give a reason for reversing this payment.', { field: 'reason' });
  const id = newId();
  await db.transaction(async (tx) => {
    const p = await tx.get<PaymentRecord>('SELECT * FROM payment_records WHERE id = ? AND workspace_id = ?', [paymentId, workspaceId]);
    if (!p) throw new AppError('not_found', 'Payment not found');
    if (p.kind !== 'payment') throw new AppError('validation', 'Only payments can be reversed');
    const already = await tx.get('SELECT 1 FROM payment_records WHERE reverses_id = ?', [paymentId]);
    if (already) throw new AppError('conflict', 'This payment has already been reversed.');
    const d = await requireDoc(tx, workspaceId, p.document_id);
    await tx.run(
      "INSERT INTO payment_records (id, workspace_id, document_id, amount_minor, paid_on, method, reference, kind, reverses_id, reason, created_at) VALUES (?, ?, ?, ?, ?, NULL, NULL, 'reversal', ?, ?, ?)",
      [id, workspaceId, p.document_id, p.amount_minor, p.paid_on, paymentId, why.slice(0, 300), nowIso()],
    );
    await logActivity(tx, {
      workspaceId, entityType: 'payment', entityId: d.id, customerId: d.customer_id, kind: 'invoice.payment_reversed',
      summary: `Payment reversed · ${d.number}`, amountMinor: -p.amount_minor, currency: d.currency,
    });
  });
  emitChange('payment_records', 'documents', 'activity_events');
  return id;
}

// ---------------------------------------------------------------------------
// Metrics
// ---------------------------------------------------------------------------

export interface CurrencyTotal {
  currency: string;
  outstanding: number;
  overdue: number;
  count: number;
  overdueCount: number;
}

/** Outstanding receivables grouped by currency — unlike currencies are never summed. */
export async function receivablesByCurrency(db: Db, workspaceId: string, today: LocalDate): Promise<CurrencyTotal[]> {
  const open = await listDocuments(db, workspaceId, { type: 'invoice', filter: 'open', today });
  const map = new Map<string, CurrencyTotal>();
  for (const d of open) {
    const s = deriveState(d, today);
    const t = map.get(d.currency) ?? { currency: d.currency, outstanding: 0, overdue: 0, count: 0, overdueCount: 0 };
    t.outstanding += s.balance;
    t.count += 1;
    if (s.isOverdue) {
      t.overdue += s.balance;
      t.overdueCount += 1;
    }
    map.set(d.currency, t);
  }
  return [...map.values()].sort((a, b) => b.outstanding - a.outstanding);
}

/** Calendar month of an instant in the business time zone, e.g. "2026-12". */
export function periodKey(instant: Date, timezone: string): string {
  return toLocalDate(instant, timezone).slice(0, 7);
}

/** Documents first issued in a usage period (voided documents still count). */
export async function countIssuedInPeriod(db: Db, workspaceId: string, key: string): Promise<number> {
  const r = await db.get<{ n: number }>(
    "SELECT COUNT(*) AS n FROM usage_events WHERE workspace_id = ? AND kind = 'document_issued' AND period_key = ?",
    [workspaceId, key],
  );
  return r?.n ?? 0;
}

export function parseSnapshot<T>(json: string | null): T | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Attachments (photos printed after the totals)
// ---------------------------------------------------------------------------

export interface DocumentAttachment {
  id: string;
  workspace_id: string;
  document_id: string;
  uri: string;
  position: number;
  created_at: string;
}

export const MAX_ATTACHMENTS = 6;

export function listAttachments(db: Db, documentId: string): Promise<DocumentAttachment[]> {
  return db.all<DocumentAttachment>('SELECT * FROM document_attachments WHERE document_id = ? ORDER BY position, created_at', [documentId]);
}

/** Drafts only: what was issued stays as it was. */
export async function addAttachment(db: Db, workspaceId: string, documentId: string, uri: string): Promise<string> {
  const id = newId();
  await db.transaction(async (tx) => {
    await requireDraft(tx, workspaceId, documentId);
    const n = await tx.get<{ n: number; m: number | null }>('SELECT COUNT(*) AS n, MAX(position) AS m FROM document_attachments WHERE document_id = ?', [documentId]);
    if ((n?.n ?? 0) >= MAX_ATTACHMENTS) throw new AppError('validation', `Up to ${MAX_ATTACHMENTS} photos per document`);
    await tx.run('INSERT INTO document_attachments (id, workspace_id, document_id, uri, position, created_at) VALUES (?, ?, ?, ?, ?, ?)', [id, workspaceId, documentId, uri, (n?.m ?? -1) + 1, nowIso()]);
  });
  emitChange('document_attachments');
  return id;
}

export async function removeAttachment(db: Db, workspaceId: string, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const a = await tx.get<DocumentAttachment>('SELECT * FROM document_attachments WHERE id = ? AND workspace_id = ?', [id, workspaceId]);
    if (!a) return;
    await requireDraft(tx, workspaceId, a.document_id);
    await tx.run('DELETE FROM document_attachments WHERE id = ?', [id]);
  });
  emitChange('document_attachments');
}
