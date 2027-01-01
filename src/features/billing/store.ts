import { requireOptionalNativeModule } from 'expo-modules-core';
import { Linking, Platform } from 'react-native';

import type { Db } from '@/db/types';
import { getSettings, setSetting, type StoreSubscription } from '@/features/settings/repo';

import { recomputePlan } from './web-license';

/**
 * Store adapter: Google Play Billing through `expo-iap` (docs/PLAY_BILLING.md).
 *
 * - Prices always come from the store (never hard-coded), so the paywall shows the buyer's
 *   real local price.
 * - Without the native module (Expo Go, tests, iOS until App Store products exist) everything
 *   reports "unavailable" with a reason — the app never shows a fake price or a fake purchase.
 * - Purchases are acknowledged with finishTransaction (Play refunds unacknowledged purchases
 *   after 3 days). Server-side verification is added once the Play service account exists.
 */
export type PlanPeriod = 'monthly' | 'annual';

/** Play Console ids — must match docs/PLAY_BILLING.md exactly. */
export const SUBSCRIPTION_ID = 'opero_pro';
export const BASE_PLAN: Record<PlanPeriod, string> = { monthly: 'monthly', annual: 'yearly' };
const PACKAGE_NAME = 'app.operopro';

export interface StoreOffer {
  period: PlanPeriod;
  /** Localized price string from the store, e.g. "$9.99". */
  price: string;
  /** "month" / "year". */
  unit: string;
  /** Play offer token for this base plan (needed to buy it). */
  offerToken: string;
  /** Store price in micros (1/1,000,000 of the currency unit), when the store gives it. */
  priceMicros?: number | null;
  /**
   * A free trial on this base plan, only when Google Play offers one to this account (Play
   * lists only offers the buyer is eligible for, e.g. first-time subscribers). Buying with
   * its token starts the trial; the plan's price applies afterwards unless cancelled.
   */
  trial?: { days: number; offerToken: string } | null;
}

/** "P7D" → 7, "P1W" → 7, "P1M" → 30 (Play's own wording is shown for months). */
export function periodDays(iso: string | null | undefined): number | null {
  const m = /^P(\d+)([DWMY])$/.exec(iso ?? '');
  if (!m) return null;
  const n = Number(m[1]);
  return m[2] === 'D' ? n : m[2] === 'W' ? n * 7 : m[2] === 'M' ? n * 30 : n * 365;
}

interface RawOffer {
  basePlanIdAndroid?: string | null;
  offerTokenAndroid?: string | null;
  displayPrice: string;
  pricingPhasesAndroid?: { pricingPhaseList?: { priceAmountMicros: string; billingPeriod: string }[] } | null;
}

/**
 * Picks, per base plan, the plain offer (fewest pricing phases) and, if Play lists one, a
 * free-trial offer (a first phase priced at zero). Pure, so it is tested without the store.
 */
export function offersFromStore(offers: readonly RawOffer[]): StoreOffer[] {
  const out: StoreOffer[] = [];
  for (const period of ['monthly', 'annual'] as const) {
    const mine = offers.filter((o) => o.basePlanIdAndroid === BASE_PLAN[period] && o.offerTokenAndroid);
    const phasesOf = (o: RawOffer) => o.pricingPhasesAndroid?.pricingPhaseList ?? [];
    const o = [...mine].sort((a, b) => (phasesOf(a).length || 1) - (phasesOf(b).length || 1))[0];
    if (!o?.offerTokenAndroid) continue;
    const phases = phasesOf(o);
    const micros = Number(phases[phases.length - 1]?.priceAmountMicros);
    const trialOffer = mine.find((x) => phasesOf(x).length > 1 && Number(phasesOf(x)[0]!.priceAmountMicros) === 0 && periodDays(phasesOf(x)[0]!.billingPeriod));
    const trialDays = trialOffer ? periodDays(phasesOf(trialOffer)[0]!.billingPeriod) : null;
    out.push({
      period, price: o.displayPrice, unit: period === 'monthly' ? 'month' : 'year', offerToken: o.offerTokenAndroid,
      priceMicros: Number.isSafeInteger(micros) && micros > 0 ? micros : null,
      trial: trialOffer?.offerTokenAndroid && trialDays ? { days: trialDays, offerToken: trialOffer.offerTokenAndroid } : null,
    });
  }
  return out;
}

/** Whole-percent saving of the yearly plan over twelve monthly payments, from store prices. */
export function yearlySavingPercent(offers: StoreOffer[]): number | null {
  const m = offers.find((o) => o.period === 'monthly')?.priceMicros;
  const y = offers.find((o) => o.period === 'annual')?.priceMicros;
  if (!m || !y || m <= 0) return null;
  const pct = Math.floor(((12 * m - y) * 100) / (12 * m));
  return pct >= 5 && pct < 100 ? pct : null;
}

export type OfferingsResult =
  | { status: 'available'; offers: StoreOffer[] }
  | { status: 'unavailable'; reason: string };

export const STORE_NAME = Platform.OS === 'ios' ? 'App Store' : 'Google Play';

type Iap = typeof import('expo-iap');
let cached: Iap | null | undefined;

/** The expo-iap module, or null where the native side isn't in this build. */
function iap(): Iap | null {
  if (cached !== undefined) return cached;
  cached = null;
  if (Platform.OS !== 'android' || !requireOptionalNativeModule('ExpoIap')) return null;
  try {
    // Loaded lazily: importing it where the native module is missing would throw.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require('expo-iap') as Iap;
  } catch {
    cached = null;
  }
  return cached;
}

/** True when this build can talk to the store (Android build with Play Billing). */
export function purchasesSupported(): boolean {
  return iap() !== null;
}

let connection: Promise<boolean> | null = null;
async function connect(m: Iap): Promise<boolean> {
  connection ??= m.initConnection().then(
    (ok) => {
      if (!ok) connection = null;
      return !!ok;
    },
    () => {
      connection = null;
      return false;
    },
  );
  return connection;
}

const UNAVAILABLE_BUILD = 'Subscriptions aren’t available in this version of the app, so everything stays unlocked here.';

export async function getOfferings(): Promise<OfferingsResult> {
  const m = iap();
  if (!m) return { status: 'unavailable', reason: UNAVAILABLE_BUILD };
  if (!(await connect(m))) return { status: 'unavailable', reason: `Couldn’t connect to ${STORE_NAME}. Check that you’re signed in to the Play Store and online, then try again.` };
  try {
    const products = await m.fetchProducts({ skus: [SUBSCRIPTION_ID], type: 'subs' });
    const product = (products ?? []).find((p) => p.id === SUBSCRIPTION_ID);
    const offers = product && 'subscriptionOffers' in product ? (product.subscriptionOffers ?? []) : [];
    const out = offersFromStore(offers);
    if (!out.length) return { status: 'unavailable', reason: `Opero Pro isn’t available in ${STORE_NAME} right now. Try again later.` };
    return { status: 'available', offers: out };
  } catch {
    return { status: 'unavailable', reason: `Couldn’t load plans from ${STORE_NAME}. Try again in a moment.` };
  }
}

type AnyPurchase = Awaited<ReturnType<Iap['getAvailablePurchases']>>[number];

function toStored(p: AnyPurchase, now: number): StoreSubscription {
  return {
    productId: p.productId,
    planId: p.currentPlanId ?? null,
    purchaseToken: p.purchaseToken ?? null,
    autoRenewing: p.isAutoRenewing,
    checkedAt: new Date(now).toISOString(),
  };
}

async function acknowledge(m: Iap, p: AnyPurchase) {
  if ('isAcknowledgedAndroid' in p && p.isAcknowledgedAndroid) return;
  await m.finishTransaction({ purchase: p, isConsumable: false });
}

export type PurchaseResult =
  | { status: 'purchased' }
  | { status: 'pending' }
  | { status: 'cancelled' }
  | { status: 'failed'; reason: string };

/**
 * Opens Google Play's payment sheet for the chosen base plan and waits for the outcome.
 * `withTrial` uses the plan's free-trial offer when Play listed one for this account.
 */
export async function purchase(db: Db, offer: StoreOffer, opts: { withTrial?: boolean } = {}): Promise<PurchaseResult> {
  const offerToken = opts.withTrial && offer.trial ? offer.trial.offerToken : offer.offerToken;
  const m = iap();
  if (!m) return { status: 'failed', reason: UNAVAILABLE_BUILD };
  if (!(await connect(m))) return { status: 'failed', reason: `Couldn’t connect to ${STORE_NAME}. Try again.` };

  return new Promise<PurchaseResult>((resolve) => {
    let done = false;
    const finish = (r: PurchaseResult) => {
      if (done) return;
      done = true;
      ok.remove();
      err.remove();
      resolve(r);
    };
    const ok = m.purchaseUpdatedListener(async (p) => {
      if (p.productId !== SUBSCRIPTION_ID) return;
      if (p.purchaseState === 'pending') return finish({ status: 'pending' });
      if (p.purchaseState !== 'purchased') return;
      try {
        await acknowledge(m, p);
        await setSetting(db, 'storeSubscription', toStored(p, Date.now()));
        await recomputePlan(db);
        finish({ status: 'purchased' });
      } catch {
        finish({ status: 'failed', reason: 'The payment went through, but Opero couldn’t confirm it yet. Open Plans and tap Restore purchases.' });
      }
    });
    const err = m.purchaseErrorListener((e) => {
      if (m.isUserCancelledError(e)) return finish({ status: 'cancelled' });
      finish({ status: 'failed', reason: m.getUserFriendlyErrorMessage(e) || 'The purchase didn’t go through.' });
    });
    m.requestPurchase({
      type: 'subs',
      request: { google: { skus: [SUBSCRIPTION_ID], subscriptionOffers: [{ sku: SUBSCRIPTION_ID, offerToken }] } },
    }).catch(() => finish({ status: 'failed', reason: `Couldn’t open ${STORE_NAME}. Try again.` }));
  });
}

/**
 * Reads the store's current subscriptions and updates Pro. Called when the app opens or comes
 * back to the front, and by Restore purchases. Failures keep the last known state (offline).
 * Returns null when the store couldn't be asked.
 */
export async function syncStorePurchases(db: Db, now = Date.now()): Promise<StoreSubscription | null | 'unavailable'> {
  const m = iap();
  if (!m || !(await connect(m))) return 'unavailable';
  let purchases: AnyPurchase[];
  try {
    purchases = await m.getAvailablePurchases();
  } catch {
    return 'unavailable';
  }
  const active = purchases.find((p) => p.productId === SUBSCRIPTION_ID && p.purchaseState === 'purchased') ?? null;
  if (active) await acknowledge(m, active).catch(() => undefined);
  const stored = active ? toStored(active, now) : null;
  const before = (await getSettings(db)).storeSubscription;
  if (JSON.stringify(before && { ...before, checkedAt: '' }) !== JSON.stringify(stored && { ...stored, checkedAt: '' }) || (stored && !before)) {
    await setSetting(db, 'storeSubscription', stored);
  }
  await recomputePlan(db, now);
  return stored;
}

export type RestoreResult = { status: 'restored' } | { status: 'nothing_found' } | { status: 'unavailable'; reason: string };

export async function restorePurchases(db: Db): Promise<RestoreResult> {
  const r = await syncStorePurchases(db);
  if (r === 'unavailable') return { status: 'unavailable', reason: purchasesSupported() ? `Couldn’t reach ${STORE_NAME}. Check your connection and try again.` : UNAVAILABLE_BUILD };
  return r ? { status: 'restored' } : { status: 'nothing_found' };
}

/** Opens the store's subscription management page for Opero Pro. */
export async function openManageSubscriptions(): Promise<void> {
  const url =
    Platform.OS === 'ios'
      ? 'https://apps.apple.com/account/subscriptions'
      : `https://play.google.com/store/account/subscriptions?sku=${SUBSCRIPTION_ID}&package=${PACKAGE_NAME}`;
  await Linking.openURL(url);
}
