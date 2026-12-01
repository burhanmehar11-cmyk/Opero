import { z } from 'zod';

import { isCurrencyCode } from '@/lib/money';

/**
 * Versioned, allowlisted action schema. Whatever produces a proposal (the on-device
 * parser today, an optional server-side model later) is untrusted: its output must pass
 * this schema before anything is shown, and again before anything is written.
 *
 * Deliberately absent in P0: sending messages, deleting records, marking invoices paid.
 */
export const PROPOSAL_VERSION = 1;
export const MAX_ACTIONS = 5;
export const MAX_ITEMS = 20;

const uuid = z.string().uuid();
const isoInstant = z.string().refine((v) => !Number.isNaN(Date.parse(v)) && /T/.test(v), 'Expected an ISO date-time');

export const customerRefSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('existing'), id: uuid, name: z.string().max(120) }).strict(),
  z.object({ kind: z.literal('new'), ref: z.string().min(1).max(20), name: z.string().max(120) }).strict(),
  z.object({ kind: z.literal('unresolved'), name: z.string().min(1).max(120), candidates: z.array(uuid).max(10) }).strict(),
]);
export type CustomerRef = z.infer<typeof customerRefSchema>;

const itemSchema = z
  .object({
    description: z.string().trim().min(1).max(500),
    quantity_milli: z.number().int().positive().max(1_000_000_000),
    unit_price_minor: z.number().int().min(0).max(1_000_000_000_000),
  })
  .strict();

const documentDraft = {
  ref: z.string().min(1).max(20),
  customer: customerRefSchema.nullable(),
  currency: z.string().refine(isCurrencyCode, 'Invalid currency'),
  title: z.string().max(200).nullable(),
  items: z.array(itemSchema).min(1).max(MAX_ITEMS),
};

export const actionSchema = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('create_customer'),
      ref: z.string().min(1).max(20),
      name: z.string().trim().min(1).max(120),
      company: z.string().trim().max(120).nullable(),
      // Never inferred: contact details stay empty unless the user types them in the preview.
      email: z.string().email().max(254).nullable(),
      phone: z.string().max(40).nullable(),
    })
    .strict(),
  z
    .object({
      type: z.literal('create_task'),
      title: z.string().trim().min(1).max(200),
      due_at: isoInstant.nullable(),
      reminder_at: isoInstant.nullable(),
      customer: customerRefSchema.nullable(),
      document_ref: z.string().max(20).nullable(),
    })
    .strict(),
  z.object({ type: z.literal('create_quote_draft'), ...documentDraft }).strict(),
  z.object({ type: z.literal('create_invoice_draft'), ...documentDraft }).strict(),
  z
    .object({
      type: z.literal('create_note'),
      customer: customerRefSchema,
      body: z.string().trim().min(1).max(5000),
    })
    .strict(),
  z
    .object({
      type: z.literal('draft_email'),
      template: z.enum(['follow_up', 'quote_delivery', 'invoice_reminder', 'thank_you']),
      customer: customerRefSchema.nullable(),
      document_id: uuid.nullable(),
    })
    .strict(),
  z
    .object({
      type: z.literal('search_records'),
      kind: z.enum(['outstanding', 'text']),
      query: z.string().max(200),
    })
    .strict(),
]);
export type ProposedAction = z.infer<typeof actionSchema>;
export type ActionType = ProposedAction['type'];

export const proposalSchema = z
  .object({
    version: z.literal(PROPOSAL_VERSION),
    intent: z.string().max(60),
    actions: z.array(actionSchema).max(MAX_ACTIONS),
    missing_fields: z.array(z.string().max(60)).max(20),
    clarification_question: z.string().max(300).nullable(),
    assumptions: z.array(z.string().max(300)).max(20),
    source_record_ids: z.array(uuid).max(50),
  })
  .strict();
export type Proposal = z.infer<typeof proposalSchema>;

export type ValidationResult = { ok: true; proposal: Proposal } | { ok: false; error: string };

/** Validates untrusted proposal data (object or JSON text). */
export function validateProposal(input: unknown): ValidationResult {
  let data = input;
  if (typeof input === 'string') {
    try {
      data = JSON.parse(input);
    } catch {
      return { ok: false, error: 'Proposal is not valid JSON' };
    }
  }
  const r = proposalSchema.safeParse(data);
  if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? 'Invalid proposal' };
  return { ok: true, proposal: r.data };
}

export const ACTION_LABEL: Record<ActionType, string> = {
  create_customer: 'New customer',
  create_task: 'Task',
  create_quote_draft: 'Quote draft',
  create_invoice_draft: 'Invoice draft',
  create_note: 'Note',
  draft_email: 'Email draft',
  search_records: 'Search',
};

export const isWriteAction = (a: ProposedAction) => a.type !== 'draft_email' && a.type !== 'search_records';
