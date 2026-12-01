import type { Db } from '@/db/types';
import { findCustomersByName, type Customer } from '@/features/customers/repo';

import type { CustomerRef, Proposal, ProposedAction } from './schema';

export interface Candidate {
  id: string;
  name: string;
  company: string | null;
}

export interface ResolvedProposal {
  proposal: Proposal;
  /** Candidate details for unresolved (ambiguous) names, keyed by name. */
  candidates: Record<string, Candidate[]>;
}

const lower = (s: string) => s.trim().toLowerCase();

/**
 * Matches customer names in a parsed proposal against the workspace. One match → linked;
 * none → a create_customer action is proposed (the user can untick it); several → the name
 * stays unresolved with candidates and a clarification question.
 */
export async function resolveProposal(db: Db, workspaceId: string, input: Proposal): Promise<ResolvedProposal> {
  const proposal: Proposal = JSON.parse(JSON.stringify(input));
  const candidates: Record<string, Candidate[]> = {};
  const byName = new Map<string, CustomerRef>();
  const newCustomers: ProposedAction[] = [];
  let refCounter = proposal.actions.filter((a) => a.type === 'create_customer').length;

  // Names introduced by create_customer actions in this same proposal.
  for (const a of proposal.actions) {
    if (a.type === 'create_customer') {
      byName.set(lower(a.name), { kind: 'new', ref: a.ref, name: a.name });
      const existing = await findCustomersByName(db, workspaceId, a.name);
      if (existing.some((c) => lower(c.name) === lower(a.name))) {
        proposal.assumptions.push(`You already have a customer named ${a.name}. Untick "New customer" if this is the same person.`);
      }
    }
  }

  const resolveRef = async (ref: CustomerRef | null): Promise<CustomerRef | null> => {
    if (!ref || ref.kind !== 'unresolved') return ref;
    const key = lower(ref.name);
    const known = byName.get(key);
    if (known) return known;
    const matches: Customer[] = await findCustomersByName(db, workspaceId, ref.name);
    let out: CustomerRef;
    if (matches.length === 1) {
      out = { kind: 'existing', id: matches[0]!.id, name: matches[0]!.name };
      proposal.source_record_ids.push(matches[0]!.id);
    } else if (matches.length === 0) {
      const newRef = `c${++refCounter}`;
      newCustomers.push({ type: 'create_customer', ref: newRef, name: ref.name, company: null, email: null, phone: null });
      out = { kind: 'new', ref: newRef, name: ref.name };
    } else {
      candidates[ref.name] = matches.map((c) => ({ id: c.id, name: c.name, company: c.company }));
      out = { kind: 'unresolved', name: ref.name, candidates: matches.map((c) => c.id) };
      if (!proposal.missing_fields.includes('customer')) proposal.missing_fields.push('customer');
      proposal.clarification_question ??= `You have ${matches.length} customers matching "${ref.name}". Which one did you mean?`;
    }
    byName.set(key, out);
    return out;
  };

  for (const a of proposal.actions) {
    if ('customer' in a) {
      (a as { customer: CustomerRef | null }).customer = await resolveRef(a.customer);
    }
  }
  proposal.actions = [...newCustomers, ...proposal.actions].slice(0, 5);
  proposal.source_record_ids = [...new Set(proposal.source_record_ids)];
  return { proposal, candidates };
}

/** Replaces an ambiguous name with the customer the user picked. */
export function chooseCandidate(proposal: Proposal, name: string, customer: Candidate): Proposal {
  const next: Proposal = JSON.parse(JSON.stringify(proposal));
  for (const a of next.actions) {
    if ('customer' in a && a.customer?.kind === 'unresolved' && lower(a.customer.name) === lower(name)) {
      (a as { customer: CustomerRef }).customer = { kind: 'existing', id: customer.id, name: customer.name };
    }
  }
  if (!next.actions.some((a) => 'customer' in a && a.customer?.kind === 'unresolved')) {
    next.missing_fields = next.missing_fields.filter((f) => f !== 'customer');
    next.clarification_question = null;
  }
  next.source_record_ids = [...new Set([...next.source_record_ids, customer.id])];
  return next;
}
