import type { LocalDate } from '@/lib/dates';

import { deriveState, type DocumentListItem } from './repo';

export type Period = 'all' | 'this_month' | 'last_month' | 'this_year' | 'last_year';

export const PERIOD_LABEL: Record<Period, string> = {
  all: 'All time', this_month: 'This month', last_month: 'Last month', this_year: 'This year', last_year: 'Last year',
};

/** Whether a document date (local YYYY-MM-DD) falls in the period, judged from "today". */
export function inPeriod(date: LocalDate, period: Period, today: LocalDate): boolean {
  if (period === 'all') return true;
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const ym = (yy: number, mm: number) => `${yy}-${String(mm).padStart(2, '0')}`;
  switch (period) {
    case 'this_month':
      return date.slice(0, 7) === ym(y, m);
    case 'last_month':
      return date.slice(0, 7) === (m === 1 ? ym(y - 1, 12) : ym(y, m - 1));
    case 'this_year':
      return date.slice(0, 4) === String(y);
    case 'last_year':
      return date.slice(0, 4) === String(y - 1);
  }
}

export interface InvoiceOverview {
  paid: number;
  unpaid: number;
  overdue: number;
  count: number;
}

/** Totals for issued invoices in one currency (integer minor units; drafts and voids skipped). */
export function invoiceOverview(docs: DocumentListItem[], currency: string, today: LocalDate): InvoiceOverview {
  const out = { paid: 0, unpaid: 0, overdue: 0, count: 0 };
  for (const d of docs) {
    if (d.type !== 'invoice' || d.currency !== currency || d.status === 'draft' || d.status === 'void') continue;
    const s = deriveState(d, today);
    out.count++;
    out.paid += s.paid;
    if (s.isOpen) {
      out.unpaid += s.balance;
      if (s.isOverdue) out.overdue += s.balance;
    }
  }
  return out;
}
