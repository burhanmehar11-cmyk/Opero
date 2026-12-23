import type { Db } from '@/db/types';
import { addDaysLocal, addMonthsLocal, type LocalDate } from '@/lib/dates';

/**
 * Money summaries per currency — different currencies are never added together.
 * "Received" is cash basis (payments by the date they were paid, reversals subtracted);
 * "Invoiced" and invoice tax are by issue date. Opero doesn't give tax advice: these are
 * the figures from your records, for you or your accountant.
 */
export type PeriodKind = 'all' | 'last_7' | 'last_30' | 'this_month' | 'last_month' | 'this_quarter' | 'last_quarter' | 'this_year' | 'last_year';

export const PERIOD_LABEL: Record<PeriodKind, string> = {
  all: 'All time', last_7: 'Last 7 days', last_30: 'Last 30 days',
  this_month: 'This month', last_month: 'Last month', this_quarter: 'This quarter', last_quarter: 'Last quarter', this_year: 'This year', last_year: 'Last year',
};

export const ALL_PERIODS = Object.keys(PERIOD_LABEL) as PeriodKind[];

/** True when a local date falls inside the period (both ends included). */
export function inRange(date: LocalDate, p: Pick<Period, 'from' | 'to'>): boolean {
  return date >= p.from && date <= p.to;
}

export interface Period { kind: PeriodKind; from: LocalDate; to: LocalDate }

export function periodRange(kind: PeriodKind, today: LocalDate): Period {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const monthStart = `${today.slice(0, 7)}-01`;
  const endOfMonth = (start: LocalDate, months: number) => {
    const next = addMonthsLocal(start, months);
    const d = new Date(Date.UTC(Number(next.slice(0, 4)), Number(next.slice(5, 7)) - 1, 0));
    return d.toISOString().slice(0, 10);
  };
  switch (kind) {
    case 'all': return { kind, from: '0000-01-01', to: '9999-12-31' };
    case 'last_7': return { kind, from: addDaysLocal(today, -6), to: today };
    case 'last_30': return { kind, from: addDaysLocal(today, -29), to: today };
    case 'this_month': return { kind, from: monthStart, to: endOfMonth(monthStart, 1) };
    case 'last_month': {
      const from = addMonthsLocal(monthStart, -1);
      return { kind, from, to: endOfMonth(from, 1) };
    }
    case 'this_quarter': {
      const from = `${y}-${String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, '0')}-01`;
      return { kind, from, to: endOfMonth(from, 3) };
    }
    case 'last_quarter': {
      const from = addMonthsLocal(`${y}-${String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, '0')}-01`, -3);
      return { kind, from, to: endOfMonth(from, 3) };
    }
    case 'this_year': return { kind, from: `${y}-01-01`, to: `${y}-12-31` };
    case 'last_year': return { kind, from: `${y - 1}-01-01`, to: `${y - 1}-12-31` };
  }
}

export interface CurrencySummary {
  currency: string;
  invoiced: number;
  invoiceCount: number;
  taxInvoiced: number;
  received: number;
  expenses: number;
  taxOnExpenses: number;
  /** Received − expenses (cash basis). */
  profit: number;
}

export async function summarize(db: Db, workspaceId: string, from: LocalDate, to: LocalDate): Promise<CurrencySummary[]> {
  const [inv, paid, exp] = await Promise.all([
    db.all<{ currency: string; total: number; tax: number; n: number }>(
      `SELECT currency, SUM(total_minor) AS total, SUM(tax_minor) AS tax, COUNT(*) AS n FROM documents
       WHERE workspace_id = ? AND type = 'invoice' AND status IN ('issued', 'sent') AND issue_date BETWEEN ? AND ? GROUP BY currency`,
      [workspaceId, from, to],
    ),
    db.all<{ currency: string; total: number }>(
      `SELECT d.currency, SUM(CASE p.kind WHEN 'reversal' THEN -p.amount_minor ELSE p.amount_minor END) AS total
       FROM payment_records p JOIN documents d ON d.id = p.document_id
       WHERE p.workspace_id = ? AND p.paid_on BETWEEN ? AND ? GROUP BY d.currency`,
      [workspaceId, from, to],
    ),
    db.all<{ currency: string; total: number; tax: number }>(
      'SELECT currency, SUM(amount_minor) AS total, SUM(tax_minor) AS tax FROM expenses WHERE workspace_id = ? AND spent_on BETWEEN ? AND ? GROUP BY currency',
      [workspaceId, from, to],
    ),
  ]);
  const map = new Map<string, CurrencySummary>();
  const get = (c: string) => {
    let s = map.get(c);
    if (!s) map.set(c, (s = { currency: c, invoiced: 0, invoiceCount: 0, taxInvoiced: 0, received: 0, expenses: 0, taxOnExpenses: 0, profit: 0 }));
    return s;
  };
  for (const r of inv) Object.assign(get(r.currency), { invoiced: r.total ?? 0, taxInvoiced: r.tax ?? 0, invoiceCount: r.n });
  for (const r of paid) get(r.currency).received = r.total ?? 0;
  for (const r of exp) Object.assign(get(r.currency), { expenses: r.total ?? 0, taxOnExpenses: r.tax ?? 0 });
  for (const s of map.values()) s.profit = s.received - s.expenses;
  return [...map.values()].sort((a, b) => b.received + b.invoiced - (a.received + a.invoiced));
}

export interface CustomerProfit {
  customer_id: string;
  name: string;
  currency: string;
  received: number;
  expenses: number;
  profit: number;
}

/** Cash received from each customer minus expenses you linked to them, per currency. */
export async function profitByCustomer(db: Db, workspaceId: string, from: LocalDate, to: LocalDate): Promise<CustomerProfit[]> {
  const rows = await db.all<{ customer_id: string; name: string; currency: string; received: number; expenses: number }>(
    `SELECT c.id AS customer_id, c.name, x.currency, SUM(x.received) AS received, SUM(x.expenses) AS expenses FROM (
       SELECT d.customer_id, d.currency, CASE p.kind WHEN 'reversal' THEN -p.amount_minor ELSE p.amount_minor END AS received, 0 AS expenses
       FROM payment_records p JOIN documents d ON d.id = p.document_id
       WHERE p.workspace_id = ? AND p.paid_on BETWEEN ? AND ? AND d.customer_id IS NOT NULL
       UNION ALL
       SELECT e.customer_id, e.currency, 0, e.amount_minor FROM expenses e
       WHERE e.workspace_id = ? AND e.spent_on BETWEEN ? AND ? AND e.customer_id IS NOT NULL
     ) x JOIN customers c ON c.id = x.customer_id GROUP BY c.id, x.currency`,
    [workspaceId, from, to, workspaceId, from, to],
  );
  return rows
    .map((r) => ({ ...r, received: r.received ?? 0, expenses: r.expenses ?? 0, profit: (r.received ?? 0) - (r.expenses ?? 0) }))
    .sort((a, b) => b.profit - a.profit);
}

export async function expensesByCategory(db: Db, workspaceId: string, from: LocalDate, to: LocalDate): Promise<{ category: string; currency: string; total: number }[]> {
  return db.all(
    'SELECT category, currency, SUM(amount_minor) AS total FROM expenses WHERE workspace_id = ? AND spent_on BETWEEN ? AND ? GROUP BY category, currency ORDER BY total DESC',
    [workspaceId, from, to],
  );
}
