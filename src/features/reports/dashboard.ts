import type { Db } from '@/db/types';
import { deriveState, listDocuments, type DocumentListItem } from '@/features/documents/repo';
import { addDaysLocal, type LocalDate } from '@/lib/dates';
import { lineAmount } from '@/lib/money';

import { inRange, type Period } from './repo';

/**
 * Invoice dashboard like the one in invoicing apps: one currency at a time (never added
 * across currencies), issued invoices only (drafts and voids left out), dated by issue date.
 * Paid + unpaid + overdue always add up to the total invoiced.
 */
export interface Slice { amount: number; count: number }
export interface Ranked { key: string; label: string; amount: number; count: number }
export interface Bucket { from: LocalDate; to: LocalDate; amount: number; count: number }

export interface InvoiceReport {
  currency: string;
  total: number;
  count: number;
  paid: Slice;
  unpaid: Slice;
  overdue: Slice;
  trend: Bucket[];
  trendStep: 'day' | 'week' | 'month';
  clients: Ranked[];
  items: Ranked[];
}

export interface ReportOptions {
  period: Pick<Period, 'from' | 'to'>;
  today: LocalDate;
  currency: string;
  customerId?: string | null;
  /** Item key from `itemKey`: only invoices with that item. */
  item?: string | null;
}

/** Items are grouped by the first line of their description, ignoring case and spaces. */
export function itemKey(description: string): string {
  return (description.split('\n')[0] ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export async function reportCurrencies(db: Db, workspaceId: string): Promise<string[]> {
  const rows = await db.all<{ currency: string }>(
    `SELECT currency FROM documents WHERE workspace_id = ? AND type = 'invoice' AND status IN ('issued', 'sent')
     GROUP BY currency ORDER BY COUNT(*) DESC`,
    [workspaceId],
  );
  return rows.map((r) => r.currency);
}

export async function invoiceReport(db: Db, workspaceId: string, o: ReportOptions): Promise<InvoiceReport> {
  const all = await listDocuments(db, workspaceId, { type: 'invoice', today: o.today });
  const lines = await db.all<{ document_id: string; description: string; quantity_milli: number; unit_price_minor: number }>(
    `SELECT i.document_id, i.description, i.quantity_milli, i.unit_price_minor FROM document_items i
     JOIN documents d ON d.id = i.document_id
     WHERE i.workspace_id = ? AND d.type = 'invoice' AND d.status IN ('issued', 'sent') AND d.currency = ?`,
    [workspaceId, o.currency],
  );
  const linesByDoc = new Map<string, typeof lines>();
  for (const l of lines) linesByDoc.set(l.document_id, [...(linesByDoc.get(l.document_id) ?? []), l]);

  const docs = all.filter(
    (d) =>
      (d.status === 'issued' || d.status === 'sent') &&
      d.currency === o.currency &&
      inRange(d.issue_date, o.period) &&
      (!o.customerId || d.customer_id === o.customerId) &&
      (!o.item || (linesByDoc.get(d.id) ?? []).some((l) => itemKey(l.description) === o.item)),
  );

  const out: InvoiceReport = {
    currency: o.currency, total: 0, count: docs.length,
    paid: { amount: 0, count: 0 }, unpaid: { amount: 0, count: 0 }, overdue: { amount: 0, count: 0 },
    trend: [], trendStep: 'day', clients: [], items: [],
  };
  const clients = new Map<string, Ranked>();
  const items = new Map<string, Ranked>();
  for (const d of docs) {
    const s = deriveState(d, o.today);
    const paid = Math.min(Math.max(s.paid, 0), d.total_minor);
    out.total += d.total_minor;
    out.paid.amount += paid;
    if (!s.isOpen) out.paid.count++;
    else if (s.isOverdue) { out.overdue.amount += d.total_minor - paid; out.overdue.count++; }
    else { out.unpaid.amount += d.total_minor - paid; out.unpaid.count++; }

    const ck = d.customer_id ?? '';
    const c = clients.get(ck) ?? { key: ck, label: d.customer_name ?? 'No customer', amount: 0, count: 0 };
    c.amount += d.total_minor;
    c.count++;
    clients.set(ck, c);

    for (const l of linesByDoc.get(d.id) ?? []) {
      const k = itemKey(l.description);
      if (o.item && k !== o.item) continue;
      const it = items.get(k) ?? { key: k, label: (l.description.split('\n')[0] ?? '').trim(), amount: 0, count: 0 };
      it.amount += lineAmount(l.quantity_milli, l.unit_price_minor);
      it.count++;
      items.set(k, it);
    }
  }
  const byAmount = (a: Ranked, b: Ranked) => b.amount - a.amount || a.label.localeCompare(b.label);
  out.clients = [...clients.values()].sort(byAmount);
  out.items = [...items.values()].sort(byAmount);
  Object.assign(out, trend(docs, o.period, o.today));
  return out;
}

const DAY = 86_400_000;
const toMs = (d: LocalDate) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));

/** Invoiced amount per day (≤ 31 days), week (≤ 26 weeks) or month. */
export function trend(docs: Pick<DocumentListItem, 'issue_date' | 'total_minor'>[], period: Pick<Period, 'from' | 'to'>, today: LocalDate): { trend: Bucket[]; trendStep: InvoiceReport['trendStep'] } {
  let from = period.from;
  let to = period.to > today ? today : period.to;
  if (from === '0000-01-01') from = docs.reduce((m, d) => (d.issue_date < m ? d.issue_date : m), to);
  if (to < from) to = from;
  const days = Math.round((toMs(to) - toMs(from)) / DAY) + 1;
  const step: InvoiceReport['trendStep'] = days <= 31 ? 'day' : days <= 26 * 7 ? 'week' : 'month';
  const buckets: Bucket[] = [];
  let start = step === 'month' ? `${from.slice(0, 7)}-01` : from;
  while (start <= to && buckets.length < 120) {
    let end: LocalDate;
    if (step === 'day') end = start;
    else if (step === 'week') end = addDaysLocal(start, 6);
    else {
      const y = Number(start.slice(0, 4));
      const m = Number(start.slice(5, 7));
      end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    }
    buckets.push({ from: start, to: end, amount: 0, count: 0 });
    start = addDaysLocal(end, 1);
  }
  for (const d of docs) {
    const b = buckets.find((x) => d.issue_date >= x.from && d.issue_date <= x.to);
    if (b) { b.amount += d.total_minor; b.count++; }
  }
  return { trend: buckets, trendStep: step };
}
