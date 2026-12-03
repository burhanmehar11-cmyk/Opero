import { z } from 'zod';

import { isCurrencyCode, lineAmount, parseMoneyInput, parseQuantityInput, QUANTITY_SCALE } from '@/lib/money';

import { findAmounts } from './amounts';
import type { ParseContext } from './parser';
import { MAX_ACTIONS, PROPOSAL_VERSION, type CustomerRef, type Proposal, type ProposedAction } from './schema';
import { parseWhen } from './when';

/**
 * Opero AI returns a "plan": what the user asked for, with facts copied from their words.
 * This module turns it into an ordinary proposal. The model never writes a proposal
 * directly, and every fact is checked against the user's own text:
 *
 *  - prices and quantities must appear in the text (or multiply to an amount that does);
 *  - a currency must be written in the text, otherwise the workspace currency is used;
 *  - email addresses and phone numbers must appear in the text;
 *  - customer names must appear in the text; they stay "unresolved" so the resolver
 *    matches them against the local database (the server never sees the customer list);
 *  - dates come from Opero's own date parser, applied to the words the model copied.
 *
 * Anything that fails a check is left empty and listed as missing, never guessed.
 * Keep the schema in step with server/ai/src/plan.ts.
 */
export const AI_PLAN_VERSION = 1;

const name = z.string().trim().min(1).max(120);
const shortText = z.string().trim().max(200);

export const planSchema = z.object({
  intent: z.string().trim().max(60),
  customers: z.array(z.object({ name, company: shortText.nullable(), email: z.string().max(254).nullable(), phone: z.string().max(40).nullable() })).max(5),
  documents: z
    .array(
      z.object({
        type: z.enum(['quote', 'invoice']),
        customer_name: name.nullable(),
        // Anything but a 3-letter code ("rupees", "Pakistani Rupee") becomes null; the app reads the currency from the text.
        currency: z.string().max(200).nullable().transform((v) => (v && /^[A-Za-z]{3}$/.test(v.trim()) ? v.trim().toUpperCase() : null)),
        title: shortText.nullable(),
        items: z.array(z.object({ description: z.string().trim().min(1).max(500), quantity: z.string().max(20), unit_price: z.string().max(30).nullable() })).min(1).max(20),
      }),
    )
    .max(5),
  tasks: z.array(z.object({ title: shortText, when: z.string().max(100).nullable(), customer_name: name.nullable(), document_index: z.number().int().min(0).max(4).nullable(), remind: z.boolean() })).max(5),
  notes: z.array(z.object({ customer_name: name, body: z.string().trim().min(1).max(5000) })).max(5),
  emails: z.array(z.object({ template: z.enum(['follow_up', 'quote_delivery', 'invoice_reminder', 'thank_you']), customer_name: name.nullable() })).max(5),
  search: z.object({ kind: z.enum(['outstanding', 'text']), query: z.string().max(200) }).nullable(),
  missing: z.array(z.string().max(60)).max(10),
  question: z.string().max(300).nullable(),
});
export type AiPlan = z.infer<typeof planSchema>;

const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, a: 1, an: 1 };
const NUMBER_TOKEN = /(\d{1,3}(?:[,.\s]\d{3})+(?:[.,]\d{1,3})?|\d+(?:[.,]\d{1,3})?)(\s?[kK]\b)?/g;

const fold = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}@.+]+/gu, ' ')
    .trim();

/** Every amount written in the text, in minor units of `currency`. */
function amountsInText(text: string, currency: string): Set<number> {
  const out = new Set<number>();
  for (const m of text.matchAll(NUMBER_TOKEN)) {
    const v = parseMoneyInput(m[1]!.replace(/\s/g, ''), currency);
    if (v !== null && v > 0) out.add(m[2] ? v * 1000 : v);
  }
  return out;
}

/** Every quantity written in the text (digits or small number words), in thousandths. */
function quantitiesInText(text: string): Set<number> {
  const out = new Set<number>([QUANTITY_SCALE]);
  for (const m of text.matchAll(NUMBER_TOKEN)) {
    const q = parseQuantityInput(m[1]!.replace(/\s/g, ''));
    if (q !== null) out.add(q);
  }
  for (const w of fold(text).split(' ')) if (NUMBER_WORDS[w]) out.add(NUMBER_WORDS[w]! * QUANTITY_SCALE);
  return out;
}

function nameInText(n: string, foldedText: string): boolean {
  const words = fold(n).split(' ').filter((w) => w.length > 1);
  if (!words.length) return false;
  const textWords = new Set(foldedText.split(' ').map((w) => w.replace(/['’]s$/, '')));
  return words.every((w) => textWords.has(w) || foldedText.includes(w));
}

const digitsOf = (s: string) => s.replace(/\D/g, '');

const tidy = (s: string) => {
  const t = s.trim().replace(/\s{2,}/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** Converts an untrusted AI plan into a proposal. Throws if the plan doesn't match the schema. */
export function planToProposal(input: unknown, text: string, ctx: ParseContext): Proposal {
  const parsed = planSchema.safeParse(input);
  if (!parsed.success) throw new Error('Invalid AI plan');
  const plan = parsed.data;
  const now = ctx.now ?? new Date();
  const folded = fold(text);
  const missing = new Set<string>();
  const assumptions: string[] = [];
  const actions: ProposedAction[] = [];

  const customerRef = (n: string | null): CustomerRef | null => {
    if (!n) return null;
    if (!nameInText(n, folded)) {
      missing.add('customer');
      assumptions.push(`“${n}” isn't in what you said, so no customer was picked.`);
      return null;
    }
    return { kind: 'unresolved', name: tidy(n), candidates: [] };
  };

  // Customers the user explicitly asked to add.
  plan.customers.forEach((c, i) => {
    if (!nameInText(c.name, folded)) {
      assumptions.push(`“${c.name}” isn't in what you said, so no customer was added.`);
      return;
    }
    const email = c.email && text.toLowerCase().includes(c.email.trim().toLowerCase()) && z.email().safeParse(c.email.trim()).success ? c.email.trim() : null;
    const phoneDigits = c.phone ? digitsOf(c.phone) : '';
    const phone = c.phone && phoneDigits.length >= 6 && digitsOf(text).includes(phoneDigits) ? c.phone.trim() : null;
    if (c.email && !email) assumptions.push(`Email for ${tidy(c.name)} left empty — add it if you have it.`);
    if (c.phone && !phone) assumptions.push(`Phone for ${tidy(c.name)} left empty — add it if you have it.`);
    const company = c.company && nameInText(c.company, folded) ? tidy(c.company) : null;
    actions.push({ type: 'create_customer', ref: `c${i + 1}`, name: tidy(c.name), company, email, phone });
  });

  // Quotes and invoices.
  const writtenCurrencies = new Set(findAmounts(text, ctx.currency).map((a) => a.currency));
  const docRefs: (string | null)[] = [];
  const docCustomers: (CustomerRef | null)[] = [];
  plan.documents.forEach((d, i) => {
    const ref = `d${i + 1}`;
    const code = d.currency?.toUpperCase() ?? null;
    let currency: string;
    if (code && isCurrencyCode(code) && (writtenCurrencies.has(code) || new RegExp(`\\b${code}\\b`, 'i').test(text))) currency = code;
    else currency = [...writtenCurrencies][0] ?? ctx.currency;
    const amounts = amountsInText(text, currency);
    const quantities = quantitiesInText(text);
    let priced = false;
    const items = d.items.map((it) => {
      let q = parseQuantityInput(it.quantity) ?? QUANTITY_SCALE;
      if (q <= 0 || !quantities.has(q)) q = QUANTITY_SCALE;
      let price = it.unit_price ? parseMoneyInput(it.unit_price, currency) : null;
      if (price !== null && !(amounts.has(price) || amounts.has(lineAmount(q, price)))) {
        assumptions.push(`Price for “${it.description}” left empty — it wasn't in what you said.`);
        price = null;
      }
      if (price !== null && price > 0) priced = true;
      if (price === null) missing.add('amount');
      return { description: tidy(it.description), quantity_milli: q, unit_price_minor: Math.max(0, price ?? 0) };
    });
    if (priced && !writtenCurrencies.size && !code) assumptions.push(`No currency given — using ${currency}`);
    const customer = customerRef(d.customer_name);
    if (!d.customer_name) missing.add('customer');
    docRefs.push(ref);
    docCustomers.push(customer);
    actions.push({ type: d.type === 'quote' ? 'create_quote_draft' : 'create_invoice_draft', ref, customer, currency, title: d.title ? tidy(d.title) : null, items });
  });

  // Tasks and reminders — dates from Opero's own parser.
  const wholeText = parseWhen(text, ctx.timezone, now);
  for (const t of plan.tasks) {
    let when = null;
    if (t.when) {
      const fromPhrase = parseWhen(t.when, ctx.timezone, now);
      const phraseInText = fold(text).includes(fold(t.when));
      if (fromPhrase && (phraseInText || (wholeText && wholeText.instant.getTime() === fromPhrase.instant.getTime()))) when = fromPhrase;
      else assumptions.push(`Couldn't confirm “${t.when}” as a date — set it in the preview.`);
    }
    const docIndex = t.document_index !== null && t.document_index < docRefs.length ? t.document_index : null;
    const documentRef = docIndex !== null ? docRefs[docIndex]! : null;
    const customer = customerRef(t.customer_name) ?? (docIndex !== null ? docCustomers[docIndex]! : null);
    let title = t.title.trim();
    if (!title) {
      if (docIndex !== null) {
        const d = plan.documents[docIndex]!;
        title = `Follow up on ${d.type}${customer ? ` for ${customer.name}` : ''}`;
      } else {
        title = 'Reminder';
        assumptions.push('No task description given — titled "Reminder".');
      }
    }
    if (when && !when.hasTime) assumptions.push('No time given — set for 9:00.');
    if (t.remind && !when) missing.add('date');
    const iso = when ? when.instant.toISOString() : null;
    actions.push({ type: 'create_task', title: tidy(title).slice(0, 200), due_at: iso, reminder_at: t.remind || when?.hasTime || documentRef ? iso : null, customer, document_ref: documentRef });
  }

  for (const n of plan.notes) {
    const customer = customerRef(n.customer_name);
    if (customer) actions.push({ type: 'create_note', customer, body: tidy(n.body) });
  }
  for (const e of plan.emails) actions.push({ type: 'draft_email', template: e.template, customer: customerRef(e.customer_name), document_id: null });
  if (plan.search) actions.push({ type: 'search_records', kind: plan.search.kind, query: plan.search.kind === 'outstanding' ? '' : plan.search.query.trim() });

  let kept = actions;
  if (actions.length > MAX_ACTIONS) {
    kept = actions.slice(0, MAX_ACTIONS);
    assumptions.push(`Only the first ${MAX_ACTIONS} actions were kept.`);
    const keptRefs = new Set(kept.flatMap((a) => ('ref' in a ? [a.ref] : [])));
    for (const a of kept) if (a.type === 'create_task' && a.document_ref && !keptRefs.has(a.document_ref)) a.document_ref = null;
  }
  for (const m of plan.missing) if (m.trim()) missing.add(m.trim().toLowerCase().slice(0, 60));

  return {
    version: PROPOSAL_VERSION,
    intent: (plan.intent.trim() || kept[0]?.type || 'unknown').slice(0, 60),
    actions: kept,
    missing_fields: [...missing].slice(0, 20),
    clarification_question: plan.question?.trim() || (kept.length ? null : 'What would you like to do?'),
    assumptions: [...new Set(assumptions)].slice(0, 20).map((a) => a.slice(0, 300)),
    source_record_ids: [],
  };
}
