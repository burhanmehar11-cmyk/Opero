import * as SecureStore from 'expo-secure-store';

import { AppError } from '@/lib/errors';

import { planToProposal } from './ai-plan';
import type { AssistantProvider } from './provider';

/**
 * Opero AI (Gemini, via Opero's own Cloud Function — see server/ai). The app never holds
 * a Gemini key. It signs in anonymously with Firebase Auth (public web API key, safe to
 * ship), sends the instruction text with an ID token, and gets back a plan that
 * planToProposal checks against the user's own words.
 *
 * What is sent: the instruction text and the workspace locale. Never customer lists,
 * documents, amounts from the database or contact details.
 */
export const GEMINI_PROVIDER_ID = 'opero-ai@1';
/** Sign-in, a cold start and the model together can take longer than the default. */
export const AI_TIMEOUT_MS = 15_000;

export interface AiConfig {
  endpoint: string;
  firebaseApiKey: string;
}

/** Inlined at build time from EAS environment variables. Both are public by design. */
export function aiConfigFromEnv(): AiConfig | null {
  const endpoint = process.env.EXPO_PUBLIC_AI_ENDPOINT?.trim();
  const firebaseApiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim();
  if (!endpoint || !firebaseApiKey || !endpoint.startsWith('https://')) return null;
  return { endpoint, firebaseApiKey };
}

export const isAiConfigured = () => aiConfigFromEnv() !== null;

export interface TokenStore {
  get(): Promise<string | null>;
  set(token: string | null): Promise<void>;
}

const REFRESH_KEY = 'opero.ai.refreshToken';
export const secureTokenStore: TokenStore = {
  get: () => SecureStore.getItemAsync(REFRESH_KEY),
  set: (t) => (t ? SecureStore.setItemAsync(REFRESH_KEY, t) : SecureStore.deleteItemAsync(REFRESH_KEY)),
};

interface Deps {
  config: AiConfig;
  store: TokenStore;
  fetch: typeof fetch;
}

async function postJson(f: typeof fetch, url: string, init: RequestInit): Promise<{ status: number; body: Record<string, unknown> | null }> {
  let res: Response;
  try {
    res = await f(url, init);
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e;
    throw new AppError('offline', 'Opero AI needs an internet connection.');
  }
  let body: Record<string, unknown> | null = null;
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    body = null;
  }
  return { status: res.status, body };
}

export function createGeminiProvider({ config, store, fetch: f }: Deps): AssistantProvider & { signOut(): Promise<void> } {
  let session: { idToken: string; expiresAt: number } | null = null;

  const authUrl = (path: string) => `${path}?key=${encodeURIComponent(config.firebaseApiKey)}`;

  async function idToken(signal: AbortSignal, force = false): Promise<string> {
    if (!force && session && session.expiresAt - 60_000 > Date.now()) return session.idToken;
    const refresh = await store.get();
    if (refresh) {
      const r = await postJson(f, authUrl('https://securetoken.googleapis.com/v1/token'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(refresh)}`,
        signal,
      });
      if (r.status === 200 && typeof r.body?.id_token === 'string') {
        session = { idToken: r.body.id_token, expiresAt: Date.now() + Number(r.body.expires_in ?? 3600) * 1000 };
        if (typeof r.body.refresh_token === 'string' && r.body.refresh_token !== refresh) await store.set(r.body.refresh_token);
        return session.idToken;
      }
      // Revoked or deleted anonymous user: start a fresh one below.
      await store.set(null);
    }
    const r = await postJson(f, authUrl('https://identitytoolkit.googleapis.com/v1/accounts:signUp'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ returnSecureToken: true }),
      signal,
    });
    if (r.status !== 200 || typeof r.body?.idToken !== 'string' || typeof r.body.refreshToken !== 'string') {
      throw new AppError('provider_unavailable', 'Could not connect to Opero AI.');
    }
    await store.set(r.body.refreshToken);
    session = { idToken: r.body.idToken, expiresAt: Date.now() + Number(r.body.expiresIn ?? 3600) * 1000 };
    return session.idToken;
  }

  async function call(text: string, locale: string | undefined, signal: AbortSignal, retry: boolean): Promise<unknown> {
    const token = await idToken(signal, !retry);
    const r = await postJson(f, config.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text, locale }),
      signal,
    });
    if (r.status === 200 && r.body && 'plan' in r.body) return r.body.plan;
    if (r.status === 401 && retry) {
      session = null;
      return call(text, locale, signal, false);
    }
    const err = (r.body?.error ?? {}) as { message?: unknown };
    const message = typeof err.message === 'string' ? err.message.slice(0, 200) : 'Opero AI is unavailable right now.';
    throw new AppError(r.status === 429 ? 'quota' : 'provider_unavailable', message);
  }

  return {
    id: GEMINI_PROVIDER_ID,
    async parse(text, ctx, signal) {
      const plan = await call(text, ctx.locale, signal, true);
      return planToProposal(plan, text, ctx);
    },
    async signOut() {
      session = null;
      await store.set(null);
    },
  };
}

let shared: ReturnType<typeof createGeminiProvider> | null = null;

/** The app-wide Opero AI provider, or null when this build has no AI configuration. */
export function geminiProvider(): ReturnType<typeof createGeminiProvider> | null {
  const config = aiConfigFromEnv();
  if (!config) return null;
  shared ??= createGeminiProvider({ config, store: secureTokenStore, fetch: (...a) => fetch(...a) });
  return shared;
}
