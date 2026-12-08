import { z } from 'zod';

import type { Db } from '@/db/types';
import { AppError } from '@/lib/errors';
import { getSettings, setSetting, type WebLicense } from '@/features/settings/repo';

/**
 * Opero Pro codes. Someone who has an Opero Pro subscription code (a Paddle transaction or
 * subscription id) can enter it to unlock Pro on this phone. Opero's server checks it with
 * Paddle; the app keeps the answer and re-checks about once a day. If a re-check can't reach
 * the server, Pro stays on until the paid period ends (plus a short grace) — offline-first.
 *
 * Store payment policies: the app never links to or advertises a web purchase; it only lets
 * a person enter a code they already have.
 */

export const DEFAULT_LICENSE_ENDPOINT = 'https://opero-ai.expo.app/api/license';
export const CODE_PATTERN = /^(txn|sub)_[a-z0-9]{26}$/;
export const RECHECK_AFTER_MS = 24 * 60 * 60 * 1000;
/** Pro stays on this long after the paid period while a renewal can't be confirmed. */
export const GRACE_MS = 3 * 24 * 60 * 60 * 1000;

export function licenseEndpoint(): string {
  const v = process.env.EXPO_PUBLIC_LICENSE_ENDPOINT;
  return v && /^https:\/\//.test(v) ? v : DEFAULT_LICENSE_ENDPOINT;
}

/** Accepts what people paste: spaces, capitals, a "Code:" prefix. */
export function normalizeCode(input: string): string | null {
  const m = /(txn|sub)_[a-z0-9]{26}/i.exec(input.trim());
  return m ? m[0].toLowerCase() : null;
}

const licenseSchema = z.object({
  active: z.boolean(),
  status: z.string(),
  period: z.enum(['monthly', 'annual']).nullable(),
  validUntil: z.string().nullable(),
  endsAt: z.string().nullable(),
  subscriptionId: z.string(),
});
const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) });

export type LicenseCheck = z.infer<typeof licenseSchema>;

export async function checkCode(code: string, fetchImpl: typeof fetch = fetch, endpoint = licenseEndpoint()): Promise<LicenseCheck> {
  let res: Response;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    res = await fetchImpl(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }), signal: controller.signal });
  } catch {
    throw new AppError('offline', 'Couldn’t reach Opero to check the code. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // fall through
  }
  if (res.ok) {
    const parsed = z.object({ license: licenseSchema }).safeParse(body);
    if (parsed.success) return parsed.data.license;
    throw new AppError('provider_unavailable', 'Opero sent an answer this version doesn’t understand. Update the app and try again.');
  }
  const err = errorSchema.safeParse(body);
  const message = err.success ? err.data.error.message : 'Couldn’t check the code right now. Try again later.';
  throw new AppError(res.status === 429 ? 'quota' : res.status >= 500 ? 'provider_unavailable' : 'validation', message);
}

/** Whether Pro is on for this stored licence at `now`. */
export function licenseActive(l: WebLicense | null, now = Date.now()): boolean {
  if (!l) return false;
  if (!l.active) return false;
  if (!l.validUntil) return true;
  return now < Date.parse(l.validUntil) + GRACE_MS;
}

function toStored(code: string, c: LicenseCheck, now: number): WebLicense {
  return { code, ...c, checkedAt: new Date(now).toISOString() };
}

/** Check a code and, if it is a Pro subscription, keep it and switch this phone to Pro. */
export async function redeemCode(db: Db, rawCode: string, fetchImpl: typeof fetch = fetch, now = Date.now()): Promise<WebLicense> {
  const code = normalizeCode(rawCode);
  if (!code) throw new AppError('validation', 'That doesn’t look like an Opero Pro code. It starts with txn_ or sub_ and has 30 characters.');
  const c = await checkCode(code, fetchImpl);
  const stored = toStored(code, c, now);
  if (!c.active) throw new AppError('validation', c.status === 'canceled' ? 'This subscription has ended, so it can’t unlock Pro.' : `This subscription is ${c.status}, so it can’t unlock Pro right now.`);
  await setSetting(db, 'webLicense', stored);
  await recomputePlan(db, now);
  return stored;
}

/**
 * Re-check a stored code when the last check is older than a day. Network problems keep the
 * current state (Pro stays on until validUntil + grace). Returns the stored licence.
 */
export async function refreshLicense(db: Db, fetchImpl: typeof fetch = fetch, now = Date.now(), force = false): Promise<WebLicense | null> {
  const { webLicense } = await getSettings(db);
  if (!webLicense) return null;
  if (!force && now - Date.parse(webLicense.checkedAt) < RECHECK_AFTER_MS) return webLicense;
  let next = webLicense;
  try {
    next = toStored(webLicense.code, await checkCode(webLicense.code, fetchImpl), now);
    await setSetting(db, 'webLicense', next);
  } catch (e) {
    // Definitive "not found / not Pro" ends the licence; anything else keeps the last answer.
    if (e instanceof AppError && e.code === 'validation') {
      next = { ...webLicense, active: false, status: 'invalid', checkedAt: new Date(now).toISOString() };
      await setSetting(db, 'webLicense', next);
    }
  }
  await recomputePlan(db, now);
  return next;
}

/** Forget the code on this phone (the subscription itself is unchanged). */
export async function removeLicense(db: Db): Promise<void> {
  await setSetting(db, 'webLicense', null);
  await recomputePlan(db);
}

/**
 * Pro is on when either source says so: an active store subscription on this device, or an
 * active Opero Pro code. Every change to either source calls this.
 */
export async function recomputePlan(db: Db, now = Date.now()): Promise<'free' | 'pro'> {
  const s = await getSettings(db);
  const plan = s.storeSubscription || licenseActive(s.webLicense, now) ? 'pro' : 'free';
  if (plan !== s.plan) await setSetting(db, 'plan', plan);
  return plan;
}
