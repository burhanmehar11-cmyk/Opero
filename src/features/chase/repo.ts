import { emitChange } from '@/db/events';
import type { Db } from '@/db/types';
import { logActivity } from '@/features/activity/repo';
import { deriveState, listDocuments, typeLabel, type DocumentListItem } from '@/features/documents/repo';
import { formatLocalDate, daysBetweenLocal, type LocalDate } from '@/lib/dates';
import { formatCode } from '@/lib/money';

/**
 * The chase list: money and decisions you're waiting on, most urgent first. Built only
 * from your records. Opero drafts the message; you send it from your own apps.
 */
export type ChaseReason = 'overdue' | 'deposit_due' | 'due_soon' | 'quote_expiring' | 'quote_waiting';

export const CHASE_LABEL: Record<ChaseReason, string> = {
  overdue: 'Overdue',
  deposit_due: 'Deposits to collect',
  due_soon: 'Due soon',
  quote_expiring: 'Quotes about to expire',
  quote_waiting: 'Quotes waiting for an answer',
};

const ORDER: ChaseReason[] = ['overdue', 'deposit_due', 'due_soon', 'quote_expiring', 'quote_waiting'];

export interface ChaseItem {
  doc: DocumentListItem;
  reason: ChaseReason;
  /** What you're asking for: balance, deposit or the quote total. */
  amount: number;
  /** Days overdue (overdue), days left (due soon / expiring) or days since issue (waiting). */
  days: number;
  customer: { name: string | null; phone: string | null; email: string | null };
  lastRemindedAt: string | null;
  /** Reminded in the last 2 days — shown, but not nagged about. */
  remindedRecently: boolean;
}

export interface ChaseOptions {
  now?: Date;
  /** Quotes count as waiting this many days after issue. */
  quoteWaitDays?: number;
  /** Invoices and quotes count as due soon within this many days. */
  soonDays?: number;
}

export async function listChase(db: Db, workspaceId: string, today: LocalDate, opts: ChaseOptions = {}): Promise<ChaseItem[]> {
  const quoteWait = opts.quoteWaitDays ?? 3;
  const soon = opts.soonDays ?? 3;
  const now = opts.now ?? new Date();
  const docs = (await listDocuments(db, workspaceId, { today })).filter((d) => d.status === 'issued' || d.status === 'sent');
  if (!docs.length) return [];
  const ids = docs.map((d) => d.id);
  const marks = ids.map(() => '?').join(',');
  const [people, nudges] = await Promise.all([
    db.all<{ id: string; name: string; phone: string | null; email: string | null }>(
      `SELECT id, name, phone, email FROM customers WHERE workspace_id = ? AND id IN (SELECT customer_id FROM documents WHERE id IN (${marks}))`,
      [workspaceId, ...ids],
    ),
    db.all<{ entity_id: string; at: string }>(
      `SELECT entity_id, MAX(created_at) AS at FROM activity_events WHERE workspace_id = ? AND kind = 'reminder.drafted' AND entity_id IN (${marks}) GROUP BY entity_id`,
      [workspaceId, ...ids],
    ),
  ]);
  const personById = new Map(people.map((p) => [p.id, p]));
  const nudgeById = new Map(nudges.map((n) => [n.entity_id, n.at]));
  const recentCutoff = new Date(now.getTime() - 2 * 86_400_000).toISOString();

  const items: ChaseItem[] = [];
  for (const doc of docs) {
    const s = deriveState(doc, today);
    let reason: ChaseReason | null = null;
    let amount = 0;
    let days = 0;
    if (doc.type === 'invoice') {
      if (!s.isOpen) continue;
      if (s.isOverdue) {
        reason = 'overdue';
        amount = s.balance;
        days = daysBetweenLocal(doc.due_date!, today);
      } else if (s.depositDue > 0) {
        reason = 'deposit_due';
        amount = s.depositDue;
        days = daysBetweenLocal(doc.issue_date, today);
      } else if (doc.due_date && daysBetweenLocal(today, doc.due_date) <= soon) {
        reason = 'due_soon';
        amount = s.balance;
        days = daysBetweenLocal(today, doc.due_date);
      }
    } else if (!s.isExpired) {
      if (doc.due_date && daysBetweenLocal(today, doc.due_date) <= soon) {
        reason = 'quote_expiring';
        days = daysBetweenLocal(today, doc.due_date);
      } else if (daysBetweenLocal(doc.issue_date, today) >= quoteWait) {
        reason = 'quote_waiting';
        days = daysBetweenLocal(doc.issue_date, today);
      }
      amount = doc.deposit_minor > 0 ? doc.deposit_minor : doc.total_minor;
    }
    if (!reason) continue;
    const p = doc.customer_id ? personById.get(doc.customer_id) : undefined;
    const last = nudgeById.get(doc.id) ?? null;
    items.push({
      doc, reason, amount, days,
      customer: { name: p?.name ?? doc.customer_name, phone: p?.phone ?? null, email: p?.email ?? null },
      lastRemindedAt: last,
      remindedRecently: !!last && last >= recentCutoff,
    });
  }
  return items.sort((a, b) =>
    Number(a.remindedRecently) - Number(b.remindedRecently)
    || ORDER.indexOf(a.reason) - ORDER.indexOf(b.reason)
    || (a.reason === 'overdue' || a.reason === 'quote_waiting' ? b.days - a.days : a.days - b.days)
    || b.amount - a.amount);
}

export type ChaseChannel = 'whatsapp' | 'sms' | 'email' | 'share' | 'copy';
const CHANNEL_LABEL: Record<ChaseChannel, string> = { whatsapp: 'WhatsApp', sms: 'Messages', email: 'email', share: 'share sheet', copy: 'clipboard' };

/**
 * Records that a reminder was opened in another app. Opero can't know whether it was
 * actually sent, so the log says "opened", never "sent".
 */
export async function logReminder(db: Db, workspaceId: string, doc: Pick<DocumentListItem, 'id' | 'type' | 'number' | 'customer_id'>, channel: ChaseChannel): Promise<void> {
  await logActivity(db, {
    workspaceId, entityType: 'document', entityId: doc.id, customerId: doc.customer_id, kind: 'reminder.drafted',
    summary: `Reminder for ${typeLabel(doc.type).toLowerCase()} ${doc.number ?? ''} opened in ${CHANNEL_LABEL[channel]}`,
  });
  emitChange('activity_events');
}

// ---------------------------------------------------------------------------
// Messages (short, for chat apps). Built only from your records; unknown facts are left out.
// ---------------------------------------------------------------------------

export interface ChaseMessageContext {
  businessName: string;
  senderName: string | null;
  locale: string;
}

const firstName = (name: string | null) => (name ? name.replace(/^Sample · /, '').trim().split(/\s+/)[0] ?? null : null);

export function buildChaseMessage(item: ChaseItem, ctx: ChaseMessageContext): string {
  const { doc } = item;
  const hi = firstName(item.customer.name) ? `Hi ${firstName(item.customer.name)},` : 'Hi,';
  const money = formatCode(item.amount, doc.currency, ctx.locale);
  const ref = `${doc.type === 'quote' ? 'quote' : 'invoice'} ${doc.number ?? ''}`.trim();
  const when = (d: string | null) => (d ? formatLocalDate(d, ctx.locale, { day: 'numeric', month: 'short' }) : null);
  const about = doc.title ? ` (${doc.title})` : '';
  const pay = doc.payment_link ? `\nPay online: ${doc.payment_link}` : '';
  const sign = `\n\nThanks,\n${ctx.senderName ? `${ctx.senderName} · ` : ''}${ctx.businessName}`;
  switch (item.reason) {
    case 'overdue':
      return `${hi} a friendly reminder that ${ref}${about} for ${money} was due on ${when(doc.due_date)}. If it's already on its way, thank you — please ignore this.${pay}${sign}`;
    case 'deposit_due':
      return `${hi} to get started, could you pay the deposit of ${money} for ${ref}${about}?${pay}${sign}`;
    case 'due_soon':
      return `${hi} just a heads-up that ${ref}${about} for ${money} is due on ${when(doc.due_date)}.${pay}${sign}`;
    case 'quote_expiring':
      return `${hi} ${ref}${about} is valid until ${when(doc.due_date)}. Would you like to go ahead? I'm happy to adjust anything.${doc.deposit_minor > 0 ? `\nA deposit of ${money} confirms the booking.${pay}` : ''}${sign}`;
    case 'quote_waiting':
      return `${hi} just checking in on ${ref}${about}. Do you have any questions, or would you like me to adjust anything?${sign}`;
  }
}

/** Phone number for wa.me only when it's in international format; otherwise the user picks the chat. */
export function whatsappUrl(phone: string | null, text: string): string {
  const intl = phone && /^\s*(\+|00)/.test(phone) ? phone.replace(/\D/g, '').replace(/^00/, '') : '';
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

export function smsUrl(phone: string, text: string, platform: 'ios' | 'android' | string): string {
  const to = phone.replace(/[^\d+]/g, '');
  return `sms:${to}${platform === 'ios' ? '&' : '?'}body=${encodeURIComponent(text)}`;
}
