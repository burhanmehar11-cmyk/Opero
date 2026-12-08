/**
 * Opero Pro web licences (Paddle Billing). A buyer's code is the Paddle transaction id shown on
 * operopro.app/thanks.html (`txn_…`) or their subscription id (`sub_…`). The server looks it up
 * with a read-only Paddle API key and tells the app whether Pro is active and until when.
 * Nothing is stored; no customer email or name is returned to the app.
 */

/** Opero Pro prices in Paddle (public ids). PADDLE_PRO_PRICE_IDS (comma-separated) overrides. */
export const DEFAULT_PRO_PRICE_IDS = ['pri_01m9amqwf729eb9x557kwps1w5', 'pri_01m9ams0p9mhb68fy6m77brm1j'];

export const CODE_PATTERN = /^(txn|sub)_[a-z0-9]{26}$/;

/** Statuses that keep Pro on. `past_due` keeps it while Paddle retries the payment. */
const ACTIVE = new Set(['active', 'trialing', 'past_due']);

export interface LicenseResult {
  active: boolean;
  /** Paddle subscription status, e.g. active, past_due, paused, canceled. */
  status: string;
  period: 'monthly' | 'annual' | null;
  /** End of the paid period (ISO). Pro stays on until then even if a re-check can't reach us. */
  validUntil: string | null;
  /** Set when the subscription is cancelled and ends at the end of the period. */
  endsAt: string | null;
  subscriptionId: string;
}

export type Lookup = (path: string) => Promise<{ status: number; body: unknown }>;

export class LicenseError extends Error {
  readonly code: 'not_found' | 'not_pro' | 'not_paid' | 'upstream';
  constructor(code: LicenseError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

interface PaddleItem { price?: { id?: string; billing_cycle?: { interval?: string } | null } | null; price_id?: string }
interface PaddleSubscription {
  id: string;
  status: string;
  items?: PaddleItem[];
  current_billing_period?: { ends_at?: string } | null;
  scheduled_change?: { action?: string; effective_at?: string } | null;
  canceled_at?: string | null;
}
interface PaddleTransaction { id: string; status: string; subscription_id?: string | null; items?: PaddleItem[] }

const priceIdOf = (i: PaddleItem) => i.price?.id ?? i.price_id ?? '';

export async function checkLicense(code: string, lookup: Lookup, proPriceIds: string[] = DEFAULT_PRO_PRICE_IDS): Promise<LicenseResult> {
  let subscriptionId = code;
  if (code.startsWith('txn_')) {
    const t = await get<PaddleTransaction>(lookup, `/transactions/${code}`);
    if (!(t.items ?? []).some((i) => proPriceIds.includes(priceIdOf(i)))) throw new LicenseError('not_pro', 'This code isn’t for Opero Pro.');
    if (!['completed', 'paid', 'billed'].includes(t.status)) throw new LicenseError('not_paid', 'This purchase hasn’t been paid yet. Try again in a few minutes.');
    if (!t.subscription_id) throw new LicenseError('not_pro', 'This purchase isn’t an Opero Pro subscription.');
    subscriptionId = t.subscription_id;
  }
  const s = await get<PaddleSubscription>(lookup, `/subscriptions/${subscriptionId}`);
  const item = (s.items ?? []).find((i) => proPriceIds.includes(priceIdOf(i)));
  if (!item) throw new LicenseError('not_pro', 'This code isn’t for Opero Pro.');
  const interval = item.price?.billing_cycle?.interval;
  const cancelling = s.scheduled_change?.action === 'cancel';
  return {
    active: ACTIVE.has(s.status),
    status: s.status,
    period: interval === 'year' ? 'annual' : interval === 'month' ? 'monthly' : null,
    validUntil: s.current_billing_period?.ends_at ?? null,
    endsAt: cancelling ? (s.scheduled_change?.effective_at ?? null) : s.status === 'canceled' ? (s.canceled_at ?? null) : null,
    subscriptionId: s.id,
  };
}

async function get<T>(lookup: Lookup, path: string): Promise<T> {
  const r = await lookup(path);
  if (r.status === 404) throw new LicenseError('not_found', 'We couldn’t find that code. Check it and try again.');
  if (r.status !== 200) throw new LicenseError('upstream', 'Couldn’t check your code right now. Try again later.');
  const data = (r.body as { data?: T } | null)?.data;
  if (!data) throw new LicenseError('upstream', 'Couldn’t check your code right now. Try again later.');
  return data;
}

/** Paddle API lookup with the server-side key. Live keys use api.paddle.com, sandbox keys the sandbox API. */
export function paddleLookup(apiKey: string, signal?: AbortSignal): Lookup {
  const base = apiKey.includes('_sdbx_') ? 'https://sandbox-api.paddle.com' : 'https://api.paddle.com';
  return async (path) => {
    const res = await fetch(`${base}${path}`, { headers: { Authorization: `Bearer ${apiKey}`, 'Paddle-Version': '1' }, signal });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      // non-JSON error page
    }
    return { status: res.status, body };
  };
}
