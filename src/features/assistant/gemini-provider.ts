import { AppError } from '@/lib/errors';

import { planToProposal } from './ai-plan';
import type { AssistantProvider } from './provider';

/**
 * Opero AI (Gemini, via Opero's endpoint on EAS Hosting — see server/ai). The app never
 * holds a Gemini key: it sends the instruction text to the endpoint, which holds the key
 * server-side, and gets back a plan that planToProposal checks against the user's words.
 *
 * What is sent: the instruction text and the workspace locale. Never customer lists,
 * documents, amounts from the database or contact details.
 */
export const GEMINI_PROVIDER_ID = 'opero-ai@1';
/** A cold start plus the model can take longer than the default provider timeout. */
export const AI_TIMEOUT_MS = 15_000;

/** Inlined at build time from the EAS environment. A public URL, not a secret. */
export function aiEndpointFromEnv(): string | null {
  const endpoint = process.env.EXPO_PUBLIC_AI_ENDPOINT?.trim();
  return endpoint && endpoint.startsWith('https://') ? endpoint : null;
}

export const isAiConfigured = () => aiEndpointFromEnv() !== null;

export function createGeminiProvider({ endpoint, fetch: f }: { endpoint: string; fetch: typeof fetch }): AssistantProvider {
  return {
    id: GEMINI_PROVIDER_ID,
    async parse(text, ctx, signal) {
      let res: Response;
      try {
        res = await f(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, locale: ctx.locale }), signal });
      } catch (e) {
        if ((e as Error)?.name === 'AbortError') throw e;
        throw new AppError('offline', 'Opero AI needs an internet connection.');
      }
      const body = (await res.json().catch(() => null)) as { plan?: unknown; error?: { message?: unknown } } | null;
      if (res.status === 200 && body && 'plan' in body) return planToProposal(body.plan, text, ctx);
      const message = typeof body?.error?.message === 'string' ? body.error.message.slice(0, 200) : 'Opero AI is unavailable right now.';
      throw new AppError(res.status === 429 ? 'quota' : 'provider_unavailable', message);
    },
  };
}

let shared: AssistantProvider | null = null;

/** The app-wide Opero AI provider, or null when this build has no AI endpoint. */
export function geminiProvider(): AssistantProvider | null {
  const endpoint = aiEndpointFromEnv();
  if (!endpoint) return null;
  shared ??= createGeminiProvider({ endpoint, fetch: (...a) => fetch(...a) });
  return shared;
}
