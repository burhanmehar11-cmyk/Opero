import { z } from 'zod';

import { checkLicense, CODE_PATTERN, DEFAULT_PRO_PRICE_IDS, LicenseError, paddleLookup } from '../../src/license';

/**
 * POST /api/license  { code }  →  { license: LicenseResult }
 *
 * Checks an Opero Pro code (Paddle transaction or subscription id) with a read-only Paddle
 * API key (PADDLE_API_KEY, visibility "Secret" on expo.dev). Stores nothing and logs no codes.
 * LICENSE_ENABLED=false turns it off. Best-effort per-IP limit against code guessing.
 */

const PER_IP_PER_MINUTE = 8;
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

const requestSchema = z.object({ code: z.string().trim().toLowerCase().regex(CODE_PATTERN) }).strict();

type ErrorCode = 'bad_request' | 'rate_limited' | 'disabled' | 'not_found' | 'not_pro' | 'not_paid' | 'upstream';
const STATUS: Record<ErrorCode, number> = { bad_request: 400, rate_limited: 429, disabled: 503, not_found: 404, not_pro: 422, not_paid: 409, upstream: 502 };
const fail = (code: ErrorCode, message: string) => Response.json({ error: { code, message } }, { status: STATUS[code], headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request): Promise<Response> {
  const key = process.env.PADDLE_API_KEY;
  if (process.env.LICENSE_ENABLED === 'false') return fail('disabled', 'Code checks are turned off right now.');
  if (!key) return fail('disabled', 'Opero Pro codes aren’t set up yet.');

  const ip = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (rateLimited(ip)) return fail('rate_limited', 'Too many tries. Wait a minute and try again.');

  let code: string;
  try {
    const parsed = requestSchema.safeParse(await request.json());
    if (!parsed.success) return fail('bad_request', 'That doesn’t look like an Opero Pro code. It starts with txn_ or sub_.');
    code = parsed.data.code;
  } catch {
    return fail('bad_request', 'Send JSON.');
  }

  const prices = (process.env.PADDLE_PRO_PRICE_IDS ?? '').split(',').map((p) => p.trim()).filter(Boolean);
  const started = Date.now();
  try {
    const license = await checkLicense(code, paddleLookup(key, AbortSignal.timeout(10_000)), prices.length ? prices : DEFAULT_PRO_PRICE_IDS);
    console.log(JSON.stringify({ event: 'license', ms: Date.now() - started, active: license.active, status: license.status }));
    return Response.json({ license }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof LicenseError) {
      console.log(JSON.stringify({ event: 'license', ms: Date.now() - started, error: e.code }));
      return fail(e.code, e.message);
    }
    console.log(JSON.stringify({ event: 'license', ms: Date.now() - started, error: 'exception' }));
    return fail('upstream', 'Couldn’t check your code right now. Try again later.');
  }
}

/** Health check: whether the key is configured and the Paddle API accepts it (no codes involved). */
export async function GET(): Promise<Response> {
  const key = process.env.PADDLE_API_KEY;
  let keyWorks: boolean | null = null;
  let keyStatus: number | null = null;
  if (key) {
    try {
      const r = await paddleLookup(key, AbortSignal.timeout(8_000))(`/subscriptions?per_page=1`);
      keyStatus = r.status;
      keyWorks = r.status === 200;
    } catch {
      keyWorks = false;
    }
  }
  return Response.json(
    { enabled: process.env.LICENSE_ENABLED !== 'false', hasKey: Boolean(key), keyWorks, keyStatus, environment: key?.includes('_sdbx_') ? 'sandbox' : key ? 'live' : null },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
