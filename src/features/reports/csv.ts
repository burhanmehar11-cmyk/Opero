import type { Db } from '@/db/types';
import type { LocalDate } from '@/lib/dates';
import { minorToMajorString } from '@/lib/money';

/**
 * CSV exports for spreadsheets and accountants. Amounts are plain decimals in each row's
 * currency (never converted or summed across currencies). Text that a spreadsheet could
 * treat as a formula is prefixed with an apostrophe.
 */
export function csvCell(v: string | number | null | undefined, kind: 'text' | 'raw' = 'text'): string {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (kind === 'text' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: (string | number | null)[][], rawColumns: number[] = []): string {
  const raw = new Set(rawColumns);
  const line = (r: (string | number | null)[]) => r.map((c, i) => csvCell(c, raw.has(i) ? 'raw' : 'text')).join(',');
  return `${[line(header), ...rows.map(line)].join('\r\n')}\r\n`;
}

const money = (minor: number | null, currency: string) => (minor === null ? '' : minorToMajorString(minor, currency));

export async function invoicesCsv(db: Db, workspaceId: string, from: LocalDate, to: LocalDate): Promise<string> {
  const rows = await db.all<{ number: string; status: string; issue_date: string; due_date: string | null; customer: string | null; currency: string; subtotal_minor: number; discount_minor: number; tax_minor: number; total_minor: number; paid: number }>(
    `SELECT d.number, d.status, d.issue_date, d.due_date, c.name AS customer, d.currency, d.subtotal_minor, d.discount_minor, d.tax_minor, d.total_minor,
       COALESCE((SELECT SUM(CASE p.kind WHEN 'reversal' THEN -p.amount_minor ELSE p.amount_minor END) FROM payment_records p WHERE p.document_id = d.id), 0) AS paid
     FROM documents d LEFT JOIN customers c ON c.id = d.customer_id
     WHERE d.workspace_id = ? AND d.type = 'invoice' AND d.status != 'draft' AND d.issue_date BETWEEN ? AND ? ORDER BY d.issue_date, d.number`,
    [workspaceId, from, to],
  );
  return toCsv(
    ['Number', 'Status', 'Issue date', 'Due date', 'Customer', 'Currency', 'Subtotal', 'Discount', 'Tax', 'Total', 'Paid', 'Balance'],
    rows.map((r) => [r.number, r.status, r.issue_date, r.due_date, r.customer, r.currency, money(r.subtotal_minor, r.currency), money(r.discount_minor, r.currency), money(r.tax_minor, r.currency), money(r.total_minor, r.currency), money(r.paid, r.currency), money(r.status === 'void' ? 0 : r.total_minor - r.paid, r.currency)]),
    [6, 7, 8, 9, 10, 11],
  );
}

export async function paymentsCsv(db: Db, workspaceId: string, from: LocalDate, to: LocalDate): Promise<string> {
  const rows = await db.all<{ paid_on: string; kind: string; number: string | null; customer: string | null; currency: string; amount_minor: number; method: string | null; reference: string | null; reason: string | null }>(
    `SELECT p.paid_on, p.kind, d.number, c.name AS customer, d.currency, p.amount_minor, p.method, p.reference, p.reason
     FROM payment_records p JOIN documents d ON d.id = p.document_id LEFT JOIN customers c ON c.id = d.customer_id
     WHERE p.workspace_id = ? AND p.paid_on BETWEEN ? AND ? ORDER BY p.paid_on, p.created_at`,
    [workspaceId, from, to],
  );
  return toCsv(
    ['Date', 'Type', 'Invoice', 'Customer', 'Currency', 'Amount', 'Method', 'Reference', 'Reason'],
    rows.map((r) => [r.paid_on, r.kind === 'reversal' ? 'Reversal' : 'Payment', r.number, r.customer, r.currency, money(r.kind === 'reversal' ? -r.amount_minor : r.amount_minor, r.currency), r.method, r.reference, r.reason]),
    [5],
  );
}

export async function expensesCsv(db: Db, workspaceId: string, from: LocalDate, to: LocalDate): Promise<string> {
  const rows = await db.all<{ spent_on: string; category: string; vendor: string | null; customer: string | null; number: string | null; currency: string; amount_minor: number; tax_minor: number; notes: string | null }>(
    `SELECT e.spent_on, e.category, e.vendor, c.name AS customer, d.number, e.currency, e.amount_minor, e.tax_minor, e.notes
     FROM expenses e LEFT JOIN customers c ON c.id = e.customer_id LEFT JOIN documents d ON d.id = e.document_id
     WHERE e.workspace_id = ? AND e.spent_on BETWEEN ? AND ? ORDER BY e.spent_on, e.created_at`,
    [workspaceId, from, to],
  );
  return toCsv(
    ['Date', 'Category', 'Vendor', 'Customer', 'Document', 'Currency', 'Amount (incl. tax)', 'Tax', 'Notes'],
    rows.map((r) => [r.spent_on, r.category, r.vendor, r.customer, r.number, r.currency, money(r.amount_minor, r.currency), money(r.tax_minor, r.currency), r.notes]),
    [6, 7],
  );
}
