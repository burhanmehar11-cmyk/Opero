import { AppError } from '@/lib/errors';

import { parseInstruction, PARSER_ID, type ParseContext } from './parser';
import { validateProposal, type Proposal } from './schema';

/**
 * Provider adapter. The on-device rules parser is always available and is the default.
 * An optional server-side AI provider can be plugged in later (Supabase Edge Function with
 * server-held credentials, quotas and a kill switch). It is NOT configured in this build,
 * and nothing in the app pretends otherwise.
 */
export interface AssistantProvider {
  id: string;
  /** Returns untrusted proposal data; it is validated before use. */
  parse(text: string, ctx: ParseContext, signal: AbortSignal): Promise<unknown>;
}

export const rulesProvider: AssistantProvider = {
  id: PARSER_ID,
  parse: async (text, ctx) => parseInstruction(text, ctx),
};

export interface ParseOutcome {
  proposal: Proposal;
  providerId: string;
  /** Set when a remote provider failed and the offline parser was used instead. */
  fallbackReason: string | null;
}

export const PROVIDER_TIMEOUT_MS = 8000;

function withTimeout<T>(p: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const controller = new AbortController();
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      controller.abort();
      reject(new AppError('provider_unavailable', 'The assistant took too long to respond.'));
    }, ms);
    p(controller.signal).then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

/**
 * Parses with the preferred provider, validating its output; on timeout, error or invalid
 * output, falls back to the deterministic parser so capture keeps working offline.
 */
export async function parseWithProviders(text: string, ctx: ParseContext, preferred: AssistantProvider | null = null, timeoutMs = PROVIDER_TIMEOUT_MS): Promise<ParseOutcome> {
  if (preferred && preferred.id !== rulesProvider.id) {
    try {
      const raw = await withTimeout((signal) => preferred.parse(text, ctx, signal), timeoutMs);
      const v = validateProposal(raw);
      if (v.ok) return { proposal: v.proposal, providerId: preferred.id, fallbackReason: null };
      return { proposal: parseInstruction(text, ctx), providerId: rulesProvider.id, fallbackReason: 'The AI response was invalid, so the offline parser was used.' };
    } catch (e) {
      const reason = e instanceof AppError && e.code === 'provider_unavailable' ? e.message : 'The AI assistant is unavailable.';
      return { proposal: parseInstruction(text, ctx), providerId: rulesProvider.id, fallbackReason: `${reason} Used the offline parser instead.` };
    }
  }
  return { proposal: parseInstruction(text, ctx), providerId: rulesProvider.id, fallbackReason: null };
}
