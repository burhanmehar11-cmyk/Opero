import { formatLocalDate } from '@/lib/dates';
import { formatMoney } from '@/lib/money';

/**
 * Editable communication drafts built only from verified records. Opero never sends them:
 * the user copies or shares the text from their own email app. If a fact isn't known it is
 * left out rather than guessed.
 */
export type EmailTemplate = 'follow_up' | 'quote_delivery' | 'invoice_reminder' | 'thank_you';

export const TEMPLATE_LABEL: Record<EmailTemplate, string> = {
  follow_up: 'Follow-up',
  quote_delivery: 'Send a quote',
  invoice_reminder: 'Payment reminder',
  thank_you: 'Thank you',
};

export interface EmailContext {
  businessName: string;
  senderName: string | null;
  customerName: string | null;
  locale: string;
  document?: {
    type: 'quote' | 'invoice';
    number: string | null;
    currency: string;
    total_minor: number;
    balance_minor: number;
    due_date: string | null;
    isOverdue: boolean;
    title: string | null;
  } | null;
  paymentInstructions?: string | null;
  /** The owner's own payment page, when set on the document. */
  paymentLink?: string | null;
}

export interface EmailDraft {
  subject: string;
  body: string;
  /** Facts that were unavailable and therefore omitted, shown to the user. */
  omitted: string[];
}

const firstName = (name: string | null) => (name ? name.trim().split(/\s+/)[0] : null);

export function buildEmail(template: EmailTemplate, ctx: EmailContext): EmailDraft {
  const omitted: string[] = [];
  const greetingName = firstName(ctx.customerName);
  if (!greetingName) omitted.push('customer name');
  const hello = greetingName ? `Hi ${greetingName},` : 'Hi,';
  const sign = `Best regards,\n${ctx.senderName ? `${ctx.senderName}\n` : ''}${ctx.businessName}`;
  const d = ctx.document ?? null;
  const money = (m: number) => (d ? formatMoney(m, d.currency, ctx.locale) : '');
  const ref = d?.number ? `${d.type === 'quote' ? 'quote' : 'invoice'} ${d.number}` : d ? `the ${d.type}` : null;
  const due = d?.due_date ? formatLocalDate(d.due_date, ctx.locale, { day: 'numeric', month: 'long', year: 'numeric' }) : null;

  switch (template) {
    case 'follow_up': {
      const about = d ? ` about ${ref}${d.title ? ` (${d.title})` : ''}` : '';
      return {
        subject: d ? `Following up on ${ref}` : `Following up — ${ctx.businessName}`,
        body: `${hello}\n\nI wanted to follow up${about}. Do you have any questions, or is there anything I can help with?\n\n${sign}`,
        omitted,
      };
    }
    case 'quote_delivery': {
      if (!d) omitted.push('quote details');
      const lines = [hello, '', d ? `Please find attached ${ref}${d.title ? ` for ${d.title}` : ''}, totalling ${money(d.total_minor)}.` : 'Please find the attached quote.'];
      if (d && due) lines.push(`This quote is valid until ${due}.`);
      else if (d) omitted.push('validity date');
      lines.push('', 'Let me know if you would like to go ahead or if anything needs adjusting.', '', sign);
      return { subject: d?.number ? `Quote ${d.number} from ${ctx.businessName}` : `Your quote from ${ctx.businessName}`, body: lines.join('\n'), omitted };
    }
    case 'invoice_reminder': {
      if (!d) omitted.push('invoice details');
      const lines = [hello, ''];
      if (d) {
        const amount = money(d.balance_minor);
        if (d.isOverdue && due) lines.push(`A friendly reminder that ${ref} for ${amount} was due on ${due}.`);
        else if (due) lines.push(`A friendly reminder that ${ref} for ${amount} is due on ${due}.`);
        else lines.push(`A friendly reminder that ${ref} for ${amount} is still outstanding.`);
      } else {
        lines.push('A friendly reminder about the outstanding invoice.');
      }
      if (ctx.paymentLink) lines.push('', `Pay online: ${ctx.paymentLink}`);
      if (ctx.paymentInstructions) lines.push('', `Payment details:\n${ctx.paymentInstructions}`);
      else if (!ctx.paymentLink) omitted.push('payment details');
      lines.push('', 'If you have already paid, please ignore this message — and thank you.', '', sign);
      return { subject: d?.number ? `Reminder: invoice ${d.number}` : 'Payment reminder', body: lines.join('\n'), omitted };
    }
    case 'thank_you':
      return {
        subject: `Thank you from ${ctx.businessName}`,
        body: `${hello}\n\nThank you for your business${d?.type === 'invoice' && d.balance_minor === 0 && d.number ? ` and for settling invoice ${d.number}` : ''}. It was a pleasure working with you.\n\n${sign}`,
        omitted,
      };
  }
}
