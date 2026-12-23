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

const UNAVAILABLE_BUILD = 'Subscriptions aren’t available in this version of the app yet. Everything stays unlocked during the beta.';

export async function getOfferings(): Promise<OfferingsResult> {
  const m = iap();
  if (!m) return { status: 'unavailable', reason: UNAVAILABLE_BUILD };
  if (!(await connect(m))) return { status: 'unavailable', reason: `Couldn’t connect to ${STORE_NAME}. Check that you’re signed in to the Play Store and online, then try again.` };
  try {
    const products = await m.fetchProducts({ skus: [SUBSCRIPTION_ID], type: 'subs' });
    const product = (products ?? []).find((p) => p.id === SUBSCRIPTION_ID);
    const offers = product && 'subscriptionOffers' in product ? (product.subscriptionOffers ?? []) : [];
    const out: StoreOffer[] = [];
    for (const period of ['monthly', 'annual'] as const) {
      // The plain base-plan offer: matching base plan, fewest pricing phases (no trial/intro).
      const candidates = offers
        .filter((o) => o.basePlanIdAndroid === BASE_PLAN[period] && o.offerTokenAndroid)
        .sort((a, b) => (a.pricingPhasesAndroid?.pricingPhaseList?.length ?? 1) - (b.pricingPhasesAndroid?.pricingPhaseList?.length ?? 1));
      const o = candidates[0];
      const phases = o?.pricingPhasesAndroid?.pricingPhaseList ?? [];
      const micros = Number(phases[phases.length - 1]?.priceAmountMicros);
      if (o?.offerTokenAndroid) out.push({ period, price: o.displayPrice, unit: period === 'monthly' ? 'month' : 'year', offerToken: o.offerTokenAndroid, priceMicros: Number.isSafeInteger(micros) && micros > 0 ? micros : null });
    }
    if (!out.length) return { status: 'unavailable', reason: `Opero Pro isn’t available in ${STORE_NAME} yet. Everything stays unlocked during the beta.` };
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

/** Opens Google Play's payment sheet for the chosen base plan and waits for the outcome. */
export async function purchase(db: Db, offer: StoreOffer): Promise<PurchaseResult> {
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
      request: { google: { skus: [SUBSCRIPTION_ID], subscriptionOffers: [{ sku: SUBSCRIPTION_ID, offerToken: offer.offerToken }] } },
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
