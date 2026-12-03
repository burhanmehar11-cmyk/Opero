import { QUANTITY_SCALE } from '@/lib/money';

import { findAmounts, findBareAmount, type AmountMatch } from './amounts';
import { MAX_ACTIONS, PROPOSAL_VERSION, type CustomerRef, type Proposal, type ProposedAction } from './schema';
import { parseWhen } from './when';

/**
 * Deterministic, offline parser: turns an instruction into a proposal of allowlisted
 * actions. It never contacts a server, never invents contact details and leaves unknown
 * customers "unresolved" for the resolver to match against the database.
 */
export const PARSER_ID = 'opero-rules@1';

export interface ParseContext {
  currency: string;
  timezone: string;
  now?: Date;
  /** Sent to Opero AI as a language hint; the offline parser ignores it. */
  locale?: string;
}

const unresolved = (name: string): CustomerRef => ({ kind: 'unresolved', name: tidyName(name), candidates: [] });

function tidyName(name: string): string {
  return name
    .replace(/['’]s$/i, '')
    .replace(/^(mr|mrs|ms|dr)\.?\s+/i, (m) => m)
    .trim()
    .split(/\s+/)
    .map((w) => (w === w.toLowerCase() ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
}

const clean = (s: string) =>
  s
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,;:\-–—]+|[\s,;:\-–—.]+$/g, '')
    .trim();

function normalize(input: string): string {
  return input
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?]+$/, '');
}

const ACTION_START = '(?:remind|create|make|add|draft|write|schedule|set|invoice|quote|bill|note|call|email|text|follow|send|prepare|new)';

/** Splits "do X, and remind me Y" into clauses at action verbs. */
export function splitClauses(text: string): string[] {
  const re = new RegExp(`(?:,?\\s+(?:and|then|also)\\s+(?:then\\s+)?|;\\s*|\\.\\s+|,\\s+)(?=${ACTION_START}\\b)`, 'gi');
  return text.split(re).map(clean).filter(Boolean);
}

// Words that end a customer name when scanning forward.
const NAME_STOP = /^(for|at|of|about|regarding|re|with|to|on|by|from|and|that|who|the|a|an|this|next|tomorrow|today|tonight|in|due|is|was|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\$|£|€)$/i;

/** Takes up to 3 name-like words from the start of `s`. */
function takeName(s: string, requireCapital = false): { name: string; rest: string } | null {
  const words = s.trim().split(/\s+/);
  const picked: string[] = [];
  for (const w of words) {
    const bare = w.replace(/[,.;:]+$/, '');
    if (!bare || NAME_STOP.test(bare) || /\d/.test(bare) || /^[$£€]/.test(bare)) break;
    if (requireCapital && !/^[A-Z]/.test(bare) && picked.length === 0) return null;
    if (requireCapital && picked.length > 0 && !/^[A-Z]/.test(bare)) break;
    picked.push(bare);
    if (w !== bare || picked.length === 3) break; // punctuation ends the name
  }
  if (!picked.length) return null;
  const consumed = words.slice(0, picked.length).join(' ');
  return { name: picked.join(' '), rest: s.trim().slice(consumed.length) };
}

interface ClauseResult {
  actions: ProposedAction[];
  assumptions: string[];
  missing: string[];
  clarification?: string;
  intent: string;
}

function parseQuantityAndRate(text: string, amounts: AmountMatch[]) {
  // "3 hours at $80", "2 x $150", "$80 per hour for 3 hours"
  const qtyBefore = /(\d+(?:\.\d{1,3})?)\s*(hours?|hrs?|h|days?|items?|units?|sessions?|pages?|x)\s*(?:at|@|x|of|for)?\s*$/i;
  for (const a of amounts) {
    const before = text.slice(0, a.start);
    const m = qtyBefore.exec(before);
    if (m) return { amount: a, quantityMilli: Math.round(Number(m[1]) * QUANTITY_SCALE), unit: m[2]!.toLowerCase(), span: [m.index, a.end] as const };
    const after = text.slice(a.end);
    const per = /^\s*(?:per|an?|\/)\s*(hour|hr|day|item|unit|session|page)\b.*?\bfor\s+(\d+(?:\.\d{1,3})?)\s*(hours?|hrs?|days?|items?|units?|sessions?|pages?)?/i.exec(after);
    if (per) return { amount: a, quantityMilli: Math.round(Number(per[2]) * QUANTITY_SCALE), unit: per[1]!.toLowerCase(), span: [a.start, a.end + per[0].length] as const };
  }
  return null;
}

function parseDocument(clause: string, type: 'quote' | 'invoice', ctx: ParseContext, ref: string): ClauseResult {
  const assumptions: string[] = [];
  const missing: string[] = [];
  // Strip the leading verb/noun: "create a quote", "quote", "invoice", "bill".
  let rest = clause.replace(/^(?:(?:please\s+)?(?:create|make|draft|prepare|send|start|write|raise|new|do)\s+)?(?:me\s+)?(?:an?\s+|the\s+)?(?:new\s+)?(?:quote|quotation|estimate|invoice|bill)\b/i, ' ');
  const amounts = findAmounts(rest, ctx.currency);
  const qr = parseQuantityAndRate(rest, amounts);
  let amount: AmountMatch | null = qr?.amount ?? amounts[0] ?? null;
  let quantityMilli = qr?.quantityMilli ?? QUANTITY_SCALE;
  if (qr) rest = rest.slice(0, qr.span[0]) + ' ' + rest.slice(qr.span[1]);
  else if (amount) rest = rest.slice(0, amount.start) + ' ' + rest.slice(amount.end);
  if (!amount) {
    const bare = findBareAmount(rest, ctx.currency);
    if (bare) {
      amount = bare;
      rest = rest.slice(0, bare.start) + ' ' + rest.slice(bare.end);
    }
  }
  if (amount?.assumption) assumptions.push(amount.assumption);
  if (amounts.length > 1 && !qr) assumptions.push('Several amounts mentioned — used the first one. Check the line items.');
  rest = clean(rest.replace(/\s*,\s*/g, ', '));

  // Customer: "for John for website design", "to Sarah", or a name straight after the verb.
  let customerName: string | null = null;
  let description: string | null = null;
  const forParts = rest.split(/\s*\bfor\b\s*/i).map(clean);
  const lead = forParts[0] ?? '';
  if (lead) {
    const toMatch = /^(?:to|for)\s+(.+)$/i.exec(lead);
    const n = takeName(toMatch ? toMatch[1]! : lead, !toMatch);
    if (n) {
      customerName = n.name;
      const leftover = clean(n.rest.replace(/^(?:'s)?\s*/, ''));
      if (leftover) description = leftover;
    }
  }
  const forSegments = forParts.slice(1).filter(Boolean);
  if (!customerName && forSegments.length >= 2) {
    customerName = takeName(forSegments[0]!)?.name ?? null;
    description = forSegments.slice(1).join(' for ');
  } else if (!customerName && forSegments.length === 1) {
    const n = takeName(forSegments[0]!, true);
    if (n && !clean(n.rest)) customerName = n.name;
    else if (n && /^(?:,|\s)/.test(n.rest)) {
      customerName = n.name;
      description = clean(n.rest);
    } else description = forSegments[0]!;
  } else if (forSegments.length) {
    description = [description, ...forSegments].filter(Boolean).join(' for ');
  }
  // "…for the March retainer due in 14 days" → "March retainer" (due dates come from payment terms).
  description = description ? clean(description.replace(/\s*\bdue\b.*$/i, '').replace(/^(?:the|a|an)\s+/i, '')) || null : null;
  if (description) description = description.charAt(0).toUpperCase() + description.slice(1);

  if (!customerName) missing.push('customer');
  if (!amount) missing.push('amount');
  const itemDescription = description || (type === 'quote' ? 'Services' : 'Services');
  if (!description) assumptions.push('No description given — line item named "Services". Edit it in the preview.');
  return {
    intent: type === 'quote' ? 'create_quote' : 'create_invoice',
    actions: [
      {
        type: type === 'quote' ? 'create_quote_draft' : 'create_invoice_draft',
        ref,
        customer: customerName ? unresolved(customerName) : null,
        currency: amount?.currency ?? ctx.currency,
        title: description,
        items: [{ description: itemDescription, quantity_milli: quantityMilli, unit_price_minor: amount?.minor ?? 0 }],
      },
    ],
    assumptions,
    missing,
  };
}

function parseTask(clause: string, ctx: ParseContext, previous: ProposedAction | undefined): ClauseResult {
  const assumptions: string[] = [];
  const when = parseWhen(clause, ctx.timezone, ctx.now);
  let text = when ? when.rest : clause;
  let customer: CustomerRef | null = null;
  let documentRef: string | null = null;

  // "remind me to X" / "remind me about X" / "reminder to X" / "todo X"
  const remind = /^(?:please\s+)?(?:remind me|reminder|set (?:a )?reminder|don'?t let me forget|add (?:a )?(?:task|to-?do)|(?:new )?task|to-?do)\b\s*(?:to|about|that|of|for)?\s*/i.exec(text);
  let title: string;
  if (remind) title = clean(text.slice(remind[0].length));
  else title = clean(text);

  // Customer from "call/email/text/meet/follow up with/ping X".
  const person = /\b(?:call|ring|phone|email|e-mail|text|message|meet(?: with)?|follow up with|follow-up with|chase|ping|visit|see|send\s+\w+\s+to|invoice|pay)\s+([A-Za-z][\w'’-]*(?:\s+[A-Z][\w'’-]*){0,2})/i.exec(title);
  if (person) {
    const n = takeName(person[1]!);
    if (n && !NOT_A_NAME.test(n.name.split(' ')[0]!)) customer = unresolved(n.name);
  }

  // "…and remind me Friday to follow up / chase payment" right after a quote or invoice:
  // a generic follow-up refers to that document and its customer.
  const docBefore = previous && (previous.type === 'create_quote_draft' || previous.type === 'create_invoice_draft') ? previous : null;
  if (docBefore && (!title || GENERIC_FOLLOW_UP.test(title))) {
    const who = docBefore.customer?.name;
    const noun = docBefore.type === 'create_quote_draft' ? 'quote' : 'invoice';
    const verb = /chase|payment|pay/i.test(title) ? 'Chase payment on' : 'Follow up on';
    title = `${verb} ${noun}${who ? ` for ${who}` : ''}`;
    customer = docBefore.customer;
    documentRef = docBefore.ref;
  }
  if (!title) {
    // "…and remind me Friday at 10" — follow up on the previous action.
    if (previous && (previous.type === 'create_quote_draft' || previous.type === 'create_invoice_draft')) {
      const who = previous.customer && previous.customer.kind !== 'existing' ? previous.customer.name : previous.customer?.name;
      title = `Follow up on ${previous.type === 'create_quote_draft' ? 'quote' : 'invoice'}${who ? ` for ${who}` : ''}`;
      customer = previous.customer;
      documentRef = previous.ref;
    } else if (previous && previous.type === 'create_customer') {
      title = `Follow up with ${previous.name}`;
      customer = { kind: 'new', ref: previous.ref, name: previous.name };
    } else {
      title = 'Reminder';
      assumptions.push('No task description given — titled "Reminder".');
    }
  }
  title = title.charAt(0).toUpperCase() + title.slice(1);
  if (when && !when.hasTime) assumptions.push('No time given — set for 9:00.');
  const iso = when ? when.instant.toISOString() : null;
  return {
    intent: 'create_task',
    // Remind when asked to, or when a specific time was given; plain to-dos just get a due date.
    actions: [{ type: 'create_task', title: title.slice(0, 200), due_at: iso, reminder_at: remind || when?.hasTime || documentRef ? iso : null, customer, document_ref: documentRef }],
    assumptions,
    missing: [],
  };
}

function parseCustomer(clause: string, ref: string): ClauseResult | null {
  const m = /^(?:please\s+)?(?:add|create|new|save)\s+(?:a\s+)?(?:new\s+)?(?:customer|client|contact)?\s*(?:called|named)?\s*(.+)$/i.exec(clause);
  if (!m) return null;
  let body = m[1]!;
  let company: string | null = null;
  const co = /\s+(?:from|at|of|with)\s+(.+)$/i.exec(body);
  if (co) {
    company = clean(co[1]!);
    body = body.slice(0, co.index);
  }
  const name = clean(body);
  if (!name || name.split(/\s+/).length > 5) return null;
  return {
    intent: 'create_customer',
    actions: [{ type: 'create_customer', ref, name: tidyName(name), company: company ? tidyName(company) : null, email: null, phone: null }],
    assumptions: [],
    missing: [],
  };
}

function parseNote(clause: string): ClauseResult | null {
  const m = /^(?:add\s+(?:a\s+)?|make\s+(?:a\s+)?)?note\s+(?:for|to|on|about)\s+(.+)$/i.exec(clause) ?? /^note\s*[:\-]\s*(.+)$/i.exec(clause);
  if (!m) return null;
  const after = m[1]!;
  const colon = after.indexOf(':');
  let name: string | null = null;
  let body: string;
  if (colon > 0 && colon < 40) {
    name = clean(after.slice(0, colon));
    body = clean(after.slice(colon + 1));
  } else {
    const n = takeName(after);
    name = n?.name ?? null;
    body = clean((n?.rest ?? after).replace(/^(?:that|-|—|,)\s*/i, ''));
  }
  if (!name) return { intent: 'create_note', actions: [], assumptions: [], missing: ['customer'], clarification: 'Which customer is this note for?' };
  if (!body) return { intent: 'create_note', actions: [], assumptions: [], missing: ['note'], clarification: `What should the note for ${tidyName(name)} say?` };
  return { intent: 'create_note', actions: [{ type: 'create_note', customer: unresolved(name), body: body.charAt(0).toUpperCase() + body.slice(1) }], assumptions: [], missing: [] };
}

function parseEmail(clause: string): ClauseResult | null {
  const m = /^(?:please\s+)?(?:write|draft|compose|prepare|create)\s+(?:me\s+)?(?:an?\s+)?(?:polite|friendly|short|quick|gentle|firm)?\s*(payment reminder|invoice reminder|reminder|follow[- ]?up|thank[- ]?you(?: note)?|quote email|email|message|note)\s*(?:email|message|note)?\s*(?:(?:to|for)\s+(.+?))?(?:\s+(?:about|regarding|re)\s+(.+))?$/i.exec(clause);
  if (!m) return null;
  const kind = m[1]!.toLowerCase();
  // "write a note for Sarah ..." is a customer note, not an email.
  if (kind === 'note' && !/email|message/i.test(clause)) return null;
  const about = (m[3] ?? '').toLowerCase();
  let template: 'follow_up' | 'quote_delivery' | 'invoice_reminder' | 'thank_you' = 'follow_up';
  if (/reminder/.test(kind) || /payment|invoice|owe/.test(about)) template = 'invoice_reminder';
  else if (/thank/.test(kind)) template = 'thank_you';
  else if (/quote/.test(kind) || /quote/.test(about)) template = 'quote_delivery';
  const name = m[2] ? takeName(m[2])?.name ?? null : null;
  return {
    intent: 'draft_email',
    actions: [{ type: 'draft_email', template, customer: name ? unresolved(name) : null, document_id: null }],
    assumptions: [],
    missing: name ? [] : ['customer'],
  };
}

function parseSearch(clause: string): ClauseResult | null {
  if (/^(?:who\s+(?:still\s+)?owes\s+(?:me|us)|what'?s?\s+(?:is\s+)?(?:outstanding|owed|unpaid)|(?:show|list|find)\s+(?:me\s+)?(?:all\s+)?(?:my\s+)?(?:unpaid|outstanding|overdue)(?:\s+invoices)?|(?:unpaid|outstanding|overdue)\s+invoices|how much am i owed)/i.test(clause)) {
    return { intent: 'search_records', actions: [{ type: 'search_records', kind: 'outstanding', query: '' }], assumptions: [], missing: [] };
  }
  const m = /^(?:find|search(?:\s+for)?|look\s+up|show\s+me|what\s+do\s+i\s+know\s+about|lookup)\s+(.+)$/i.exec(clause);
  if (m) return { intent: 'search_records', actions: [{ type: 'search_records', kind: 'text', query: clean(m[1]!).slice(0, 200) }], assumptions: [], missing: [] };
  return null;
}

/** Words that follow "call/chase/email" but are not people. */
const NOT_A_NAME = /^(me|him|her|them|back|up|the|a|an|my|it|payment|payments|invoice|invoices|quote|quotes|deposit|money|client|customer|about|regarding|in|on)$/i;
/** Task text that only says "follow up" without new content. */
const GENERIC_FOLLOW_UP = /^(?:to\s+)?(?:follow[- ]?up|check in|chase(?: (?:it|them|payment|the payment|up))?|chase payment|ping (?:them|her|him)|get paid|send (?:a )?reminder)(?:\s+(?:on|about|with)\s+(?:it|this|that|the (?:quote|invoice)|them|her|him))?$/i;

const TASK_START = /^(?:please\s+)?(?:remind|reminder|set (?:a )?reminder|don'?t let me forget|add (?:a )?(?:task|to-?do)|(?:new )?task\b|to-?do\b|call|ring|phone|email|e-mail|text|message|follow[- ]?up|chase|ping|meet|book|schedule|send|pay|check|review|visit|pick up|buy|order)/i;

export function parseInstruction(input: string, ctx: ParseContext): Proposal {
  const text = normalize(input);
  const proposal: Proposal = {
    version: PROPOSAL_VERSION,
    intent: 'unknown',
    actions: [],
    missing_fields: [],
    clarification_question: null,
    assumptions: [],
    source_record_ids: [],
  };
  if (!text) {
    proposal.missing_fields.push('instruction');
    proposal.clarification_question = 'What would you like to do?';
    return proposal;
  }
  const intents: string[] = [];
  let docCount = 0;
  let custCount = 0;
  for (const clause of splitClauses(text)) {
    if (proposal.actions.length >= MAX_ACTIONS) {
      proposal.assumptions.push(`Only the first ${MAX_ACTIONS} actions were kept.`);
      break;
    }
    const previous = proposal.actions[proposal.actions.length - 1];
    let r: ClauseResult | null = parseSearch(clause) ?? parseEmail(clause) ?? parseNote(clause);
    if (!r) {
      const doc = /^(?:(?:please\s+)?(?:create|make|draft|prepare|send|start|write|raise|new|do)\s+(?:me\s+)?(?:an?\s+|the\s+)?(?:new\s+)?)?(quote|quotation|estimate|invoice|bill)\b/i.exec(clause);
      if (doc) {
        const type = /invoice|bill/i.test(doc[1]!) ? 'invoice' : 'quote';
        r = parseDocument(clause, type, ctx, `d${++docCount}`);
      }
    }
    if (!r && TASK_START.test(clause)) r = parseTask(clause, ctx, previous);
    if (!r) r = parseCustomer(clause, `c${++custCount}`);
    if (!r) {
      // A bare time/date phrase following an action ("…, Friday at 10") → reminder.
      if (previous && parseWhen(clause, ctx.timezone, ctx.now)) r = parseTask(`remind me ${clause}`, ctx, previous);
    }
    if (!r) {
      proposal.missing_fields.push('intent');
      proposal.clarification_question =
        `I couldn't work out what to do with "${clause.slice(0, 80)}". Try something like "Quote Sarah $750 for branding" or "Remind me to call John tomorrow at 9" — or use the manual forms.`;
      continue;
    }
    intents.push(r.intent);
    proposal.actions.push(...r.actions);
    proposal.assumptions.push(...r.assumptions);
    proposal.missing_fields.push(...r.missing);
    if (r.clarification && !proposal.clarification_question) proposal.clarification_question = r.clarification;
  }
  proposal.intent = intents.length > 1 ? 'multi' : intents[0] ?? 'unknown';
  proposal.missing_fields = [...new Set(proposal.missing_fields)];
  proposal.assumptions = [...new Set(proposal.assumptions)];
  return proposal;
}
