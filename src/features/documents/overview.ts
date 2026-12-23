import type { LocalDate } from '@/lib/dates';

import { deriveState, type DocumentListItem } from './repo';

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
    // Same split as the Report: unpaid is open and not yet overdue.
    if (s.isOpen) {
      if (s.isOverdue) out.overdue += s.balance;
      else out.unpaid += s.balance;
    }
  }
  return out;
}
