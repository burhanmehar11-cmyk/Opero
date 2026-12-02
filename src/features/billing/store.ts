import { Linking, Platform } from 'react-native';

/**
 * Store adapter. Real purchases need RevenueCat + App Store / Google Play products, a
 * development build and founder approval (see docs/COSTS.md). Until then this adapter
 * reports "unavailable" — the app never shows a fake price or a fake purchase.
 */
export type PlanPeriod = 'monthly' | 'annual';

export interface StoreOffer {
  period: PlanPeriod;
  /** Localized price string from the store, e.g. "$14.99". */
  price: string;
  /** "month" / "year". */
  unit: string;
}

export type OfferingsResult =
  | { status: 'available'; offers: StoreOffer[] }
  | { status: 'unavailable'; reason: string };

export const STORE_NAME = Platform.OS === 'ios' ? 'App Store' : 'Google Play';

export async function getOfferings(): Promise<OfferingsResult> {
  return { status: 'unavailable', reason: 'Subscriptions aren’t connected in this build yet. Everything stays unlocked during the beta.' };
}

export type RestoreResult = { status: 'restored' } | { status: 'nothing_found' } | { status: 'unavailable'; reason: string };

export async function restorePurchases(): Promise<RestoreResult> {
  return { status: 'unavailable', reason: `Purchases aren’t connected in this build, so there’s nothing to restore from the ${STORE_NAME} yet.` };
}

/** Opens the owning store's subscription management page (works without any SDK). */
export async function openManageSubscriptions(): Promise<void> {
  const url = Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions';
  await Linking.openURL(url);
}
