import { formatLocalDate, type LocalDate } from '@/lib/dates';
import { formatCode } from '@/lib/money';

import { deriveState, type CustomerSnapshot, type DocumentRow } from '../documents/repo';

/**
 * The short message that goes with a quote or invoice when you send it from WhatsApp, email
 * or another app. Built only from your own records: unknown facts (no due date, no payment
 * link, no customer name) are simply left out, never guessed.
 */
export interface SendMessageContext {
  businessName: string;
  senderName: string | null;
  locale: string;
  today: LocalDate;
  /** What goes with the message; the PDF by default. */
  attachment?: 'pdf' | 'image';
}

export type SendDoc = Pick<DocumentRow, 'type' | 'status' | 'number' | 'title' | 'currency' | 'total_minor' | 'due_date' | 'payment_link'> & {
  paid_minor: number;
  deposit_minor?: number;
};

const firstName = (name: string | null | undefined) => (name ? name.replace(/^Sample · /, '').trim().split(/\s+/)[0] || null : null);

export function sendSubject(doc: Pick<SendDoc, 'type' | 'number' | 'title'>, businessName: string): string {
  const ref = `${doc.type === 'quote' ? 'Quote' : 'Invoice'} ${doc.number ?? ''}`.trim();
  return [ref, doc.title, businessName].filter(Boolean).join(' · ');
}

export function buildSendMessage(doc: SendDoc, customer: Pick<CustomerSnapshot, 'name'> | null, ctx: SendMessageContext): string {
  const s = deriveState(doc, ctx.today);
  const money = (m: number) => formatCode(m, doc.currency, ctx.locale);
  const when = (d: string | null) => (d ? formatLocalDate(d, ctx.locale, { day: 'numeric', month: 'short', year: 'numeric' }) : null);
  const hi = firstName(customer?.name) ? `Hi ${firstName(customer?.name)},` : 'Hi,';
  const ref = `${doc.type === 'quote' ? 'quote' : 'invoice'} ${doc.number ?? ''}`.trim();
  const about = doc.title ? ` for ${doc.title}` : '';
  const pay = doc.payment_link ? `\nPay online: ${doc.payment_link}` : '';
  const sign = `\n\nThanks,\n${ctx.senderName ? `${ctx.senderName} · ` : ''}${ctx.businessName}`;
  const pdf = ctx.attachment === 'image' ? `The ${doc.type === 'quote' ? 'quote' : 'invoice'} is attached as an image.` : 'The PDF is attached.';

  if (doc.type === 'quote') {
    const valid = when(doc.due_date) ? `, valid until ${when(doc.due_date)}` : '';
    const deposit = (doc.deposit_minor ?? 0) > 0 ? `\nA deposit of ${money(doc.deposit_minor ?? 0)} confirms the booking.${pay}` : '';
    return `${hi} here's ${ref}${about}: ${money(doc.total_minor)}${valid}. ${pdf} Just reply to go ahead, or if you'd like anything changed.${deposit}${sign}`;
  }

  if (s.isOpen && s.depositDue > 0) {
    return `${hi} here's ${ref}${about}: ${money(doc.total_minor)}. ${pdf} To get started, please pay the deposit of ${money(s.depositDue)}.${pay}${sign}`;
  }
  if (s.isOpen) {
    const due = when(doc.due_date) ? `, due ${when(doc.due_date)}` : '';
    const part = s.paid > 0 ? ` (${money(s.balance)} left to pay after ${money(s.paid)} received)` : '';
    return `${hi} here's ${ref}${about}: ${money(doc.total_minor)}${part}${due}. ${pdf}${pay}${sign}`;
  }
  // Paid in full: a receipt-style note, no payment request.
  return `${hi} here's ${ref}${about} for your records: ${money(doc.total_minor)}, paid in full. ${pdf} Thank you!${sign}`;
}

/** Digits for WhatsApp's chat id, only when the number has an international prefix (+ or 00). */
export function internationalDigits(phone: string | null | undefined): string | null {
  if (!phone || !/^\s*(\+|00)/.test(phone)) return null;
  const digits = phone.replace(/\D/g, '').replace(/^00/, '');
  return digits.length >= 7 ? digits : null;
}
