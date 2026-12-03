import { z } from 'zod';

import { emitChange } from '@/db/events';
import type { Db, SqlValue } from '@/db/types';
import { isValidLocalDate, nowIso, type LocalDate } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { newId } from '@/lib/ids';
import { isCurrencyCode } from '@/lib/money';
import { optionalText, parseInput } from '@/lib/validation';

/** Business costs, recorded by the owner. Amounts include tax, as printed on the receipt. */
export const EXPENSE_CATEGORIES = [
  'Materials & supplies',
  'Subcontractors',
  'Software & subscriptions',
  'Equipment & tools',
  'Travel & mileage',
  'Vehicle & fuel',
  'Marketing & advertising',
  'Office & phone',
  'Professional fees',
  'Bank & payment fees',
  'Meals',
  'Training',
  'Other',
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface Expense {
  id: string;
  workspace_id: string;
  spent_on: LocalDate;
  amount_minor: number;
  tax_minor: number;
  currency: string;
  category: string;
  vendor: string | null;
  notes: string | null;
  customer_id: string | null;
  document_id: string | null;
  receipt_uri: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseListItem extends Expense {
  customer_name: string | null;
  document_number: string | null;
}

export const expenseInputSchema = z
  .object({
    spent_on: z.string().refine(isValidLocalDate, 'Choose a date'),
    amount_minor: z.number().int().positive('Enter an amount greater than zero').max(1_000_000_000_000),
    tax_minor: z.number().int().min(0, 'Tax can’t be negative').optional(),
    currency: z.string().refine(isCurrencyCode, 'Choose a currency'),
    category: z.enum(EXPENSE_CATEGORIES, { message: 'Choose a category' }),
    vendor: optionalText(120),
    notes: optionalText(1000),
    customer_id: z.string().nullable().optional(),
    document_id: z.string().nullable().optional(),
    receipt_uri: z.string().max(1000).nullable().optional(),
  })
  .strict()
  .refine((v) => (v.tax_minor ?? 0) <= v.amount_minor, { message: 'Tax can’t be more than the amount', path: ['tax_minor'] });
export type ExpenseInput = z.input<typeof expenseInputSchema>;

async function checkLinks(db: Db, workspaceId: string, v: { customer_id?: string | null; document_id?: string | null }) {
  if (v.customer_id && !(await db.get('SELECT 1 FROM customers WHERE id = ? AND workspace_id = ?', [v.customer_id, workspaceId]))) {
    throw new AppError('validation', 'Customer not found');
  }
  if (v.document_id && !(await db.get('SELECT 1 FROM documents WHERE id = ? AND workspace_id = ?', [v.document_id, workspaceId]))) {
    throw new AppError('validation', 'Document not found');
  }
}

export async function createExpense(db: Db, workspaceId: string, input: ExpenseInput, opts: { id?: string } = {}): Promise<string> {
  const v = parseInput(expenseInputSchema, input);
  const id = opts.id ?? newId();
  let duplicate = false;
  await db.transaction(async (tx) => {
    // A form-generated id makes a double tap save once.
    if (await tx.get('SELECT 1 FROM expenses WHERE id = ?', [id])) {
      duplicate = true;
      return;
    }
    await checkLinks(tx, workspaceId, v);
    const now = nowIso();
    await tx.run(
      `INSERT INTO expenses (id, workspace_id, spent_on, amount_minor, tax_minor, currency, category, vendor, notes, customer_id, document_id, receipt_uri, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, workspaceId, v.spent_on, v.amount_minor, v.tax_minor ?? 0, v.currency, v.category, v.vendor ?? null, v.notes ?? null, v.customer_id ?? null, v.document_id ?? null, v.receipt_uri ?? null, now, now],
    );
  });
  if (!duplicate) emitChange('expenses');
  return id;
}

export async function updateExpense(db: Db, workspaceId: string, id: string, input: ExpenseInput): Promise<void> {
  const v = parseInput(expenseInputSchema, input);
  await db.transaction(async (tx) => {
    if (!(await tx.get('SELECT 1 FROM expenses WHERE id = ? AND workspace_id = ?', [id, workspaceId]))) throw new AppError('not_found', 'Expense not found');
    await checkLinks(tx, workspaceId, v);
    await tx.run(
      `UPDATE expenses SET spent_on = ?, amount_minor = ?, tax_minor = ?, currency = ?, category = ?, vendor = ?, notes = ?, customer_id = ?, document_id = ?, receipt_uri = ?, updated_at = ?
       WHERE id = ?`,
      [v.spent_on, v.amount_minor, v.tax_minor ?? 0, v.currency, v.category, v.vendor ?? null, v.notes ?? null, v.customer_id ?? null, v.document_id ?? null, v.receipt_uri ?? null, nowIso(), id],
    );
  });
  emitChange('expenses');
}

export async function deleteExpense(db: Db, workspaceId: string, id: string): Promise<void> {
  await db.run('DELETE FROM expenses WHERE id = ? AND workspace_id = ?', [id, workspaceId]);
  emitChange('expenses');
}

export async function getExpense(db: Db, workspaceId: string, id: string): Promise<Expense | null> {
  return db.get<Expense>('SELECT * FROM expenses WHERE id = ? AND workspace_id = ?', [id, workspaceId]);
}

export async function listExpenses(db: Db, workspaceId: string, opts: { from?: LocalDate; to?: LocalDate; customerId?: string; limit?: number } = {}): Promise<ExpenseListItem[]> {
  const params: SqlValue[] = [workspaceId];
  let where = 'e.workspace_id = ?';
  if (opts.from) { where += ' AND e.spent_on >= ?'; params.push(opts.from); }
  if (opts.to) { where += ' AND e.spent_on <= ?'; params.push(opts.to); }
  if (opts.customerId) { where += ' AND e.customer_id = ?'; params.push(opts.customerId); }
  const limit = opts.limit ? ` LIMIT ${Math.max(1, Math.floor(opts.limit))}` : '';
  return db.all<ExpenseListItem>(
    `SELECT e.*, c.name AS customer_name, d.number AS document_number FROM expenses e
     LEFT JOIN customers c ON c.id = e.customer_id LEFT JOIN documents d ON d.id = e.document_id
     WHERE ${where} ORDER BY e.spent_on DESC, e.created_at DESC${limit}`,
    params,
  );
}
