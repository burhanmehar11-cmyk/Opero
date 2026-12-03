import { z } from 'zod';

import { MAX_INPUT_CHARS, PLAN_VERSION, planResponseSchema, planSchema, SYSTEM_INSTRUCTION } from '../../src/plan';

/**
 * POST /api/assist  { text, locale? }  →  { version, plan }
 *
 * Runs on EAS Hosting. The Gemini key is a server-side secret (GEMINI_API_KEY, visibility
 * "Secret" on expo.dev) and never reaches the app. The user's text is not logged or stored.
 *
 * Limits:
 *  - AI_ENABLED=false turns the endpoint off (kill switch; the app falls back offline).
 *  - Input ≤ 2,000 characters, output ≤ 2,048 tokens, 27 s overall budget.
 *  - GEMINI_FALLBACK_MODELS (comma-separated) are tried when the main model is overloaded.
 *  - Best-effort per-IP limit per server instance (not a hard cap: instances don't share it).
 *  - The hard cost cap is the Gemini API quota set on the key's Google Cloud project.
 */

const PER_IP_PER_MINUTE = 10;
const hits = new Map<string, { windowStart: number; count: number }>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.windowStart > 60_000) {
    if (hits.size > 5000) hits.clear();
    hits.set(ip, { windowStart: now, count: 1 });
    return false;
  }
  h.count += 1;
  return h.count > PER_IP_PER_MINUTE;
}

const requestSchema = z.object({ text: z.string().trim().min(1).max(MAX_INPUT_CHARS), locale: z.string().max(35).optional() }).strict();

type ErrorCode = 'bad_request' | 'rate_limited' | 'disabled' | 'upstream';
const STATUS: Record<ErrorCode, number> = { bad_request: 400, rate_limited: 429, disabled: 503, upstream: 502 };
const fail = (code: ErrorCode, message: string) => Response.json({ error: { code, message } }, { status: STATUS[code], headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request): Promise<Response> {
  const started = Date.now();
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (process.env.AI_ENABLED === 'false') return fail('disabled', 'Opero AI is turned off right now.');
  if (!key || !model) return fail('disabled', 'Opero AI is not set up yet.');

  const ip = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (rateLimited(ip)) return fail('rate_limited', 'Too many AI requests. Try again in a minute.');

  let body: z.infer<typeof requestSchema>;
  try {
    const parsed = requestSchema.safeParse(await request.json());
    if (!parsed.success) return fail('bad_request', `Instruction must be 1–${MAX_INPUT_CHARS} characters.`);
    body = parsed.data;
  } catch {
    return fail('bad_request', 'Send JSON.');
  }

  // Try the configured model, then fallbacks when one is overloaded (503) or rate-limited (429).
  const models = [model, ...(process.env.GEMINI_FALLBACK_MODELS ?? '').split(',').map((m) => m.trim()).filter(Boolean)];
  const deadline = started + 27_000;
  let res: Response | null = null;
  const attempts: string[] = [];
  for (const m of models) {
    const remaining = deadline - Date.now();
    if (remaining < 3_000) break;
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
          contents: [{ role: 'user', parts: [{ text: `Locale: ${body.locale ?? 'unknown'}\nInstruction:\n"""\n${body.text}\n"""` }] }],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 2048,
            responseMimeType: 'application/json',
            responseSchema: planResponseSchema,
            // Extraction doesn't need long reasoning; keeps answers fast and cheap.
            thinkingConfig: { thinkingLevel: process.env.GEMINI_THINKING_LEVEL || 'low' },
          },
        }),
        signal: AbortSignal.timeout(Math.min(remaining, 13_000)),
      });
    } catch (e) {
      res = null;
      const reason = `${m}: ${(e as Error)?.name === 'TimeoutError' ? 'timed out' : (e as Error)?.name} after ${Date.now() - started} ms`;
      attempts.push(reason);
      console.error('assist: Gemini unreachable', { model: m, reason, ms: Date.now() - started });
      continue;
    }
    if (res.ok) break;
    const err = (await res.json().catch(() => null)) as { error?: { status?: string; message?: string } } | null;
    const reason = `${m}: ${res.status} ${err?.error?.status ?? ''} ${(err?.error?.message ?? '').slice(0, 120)}`.trim();
    attempts.push(reason);
    console.error('assist: Gemini error', { reason, ms: Date.now() - started });
    if (res.status !== 503 && res.status !== 429) break;
  }

  if (!res || !res.ok) {
    if (res?.status === 429) return fail('rate_limited', 'Opero AI has reached its limit for now.');
    return Response.json({ error: { code: 'upstream', message: 'Opero AI is busy or unavailable right now.', attempts } }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }

  type GeminiResponse = { candidates?: { content?: { parts?: { text?: string }[] } }[]; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number } };
  const data = (await res.json().catch(() => null)) as GeminiResponse | null;
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return fail('upstream', 'The AI response could not be read.');
  }
  const plan = planSchema.safeParse(raw);
  if (!plan.success) {
    const issue = plan.error.issues[0];
    const where = `${issue?.path.join('.') ?? '?'}: ${issue?.code ?? ''}`;
    console.error('assist: plan rejected', { where });
    return Response.json({ error: { code: 'upstream', message: 'The AI response did not match the expected format.', where } }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }

  console.log('assist ok', { ms: Date.now() - started, inTokens: data?.usageMetadata?.promptTokenCount, outTokens: data?.usageMetadata?.candidatesTokenCount });
  return Response.json({ version: PLAN_VERSION, plan: plan.data }, { headers: { 'Cache-Control': 'no-store' } });
}

/**
 * GET /api/assist → health check: whether the endpoint is configured and which Flash models
 * the key can use (from Gemini's free models.list call). Returns no secrets and no user data.
 */
export async function GET(): Promise<Response> {
  const key = process.env.GEMINI_API_KEY;
  const out: { enabled: boolean; hasKey: boolean; model: string | null; modelAvailable: boolean | null; flashModels: string[] } = {
    enabled: process.env.AI_ENABLED !== 'false',
    hasKey: Boolean(key),
    model: process.env.GEMINI_MODEL ?? null,
    modelAvailable: null,
    flashModels: [],
  };
  if (key) {
    try {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(10_000) });
      if (res.ok) {
        const data = (await res.json()) as { models?: { name?: string; supportedGenerationMethods?: string[] }[] };
        const ids = (data.models ?? []).filter((m) => m.supportedGenerationMethods?.includes('generateContent')).map((m) => (m.name ?? '').replace(/^models\//, ''));
        out.flashModels = ids.filter((id) => id.includes('flash'));
        out.modelAvailable = out.model ? ids.includes(out.model) : null;
      }
    } catch {
      // health check only
    }
  }
  return Response.json(out, { headers: { 'Cache-Control': 'no-store' } });
}
