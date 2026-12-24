import { Alert, Linking, Platform, Share } from 'react-native';

import type { Db } from '@/db/types';
import { listDocuments } from '@/features/documents/repo';
import { getSettings, setSetting } from '@/features/settings/repo';
import type { LocalDate } from '@/lib/dates';

export const PLAY_PACKAGE = 'app.operopro';
export const PLAY_URL = `https://play.google.com/store/apps/details?id=${PLAY_PACKAGE}`;
export const SUPPORT_EMAIL = 'support@operopro.app';

/** Rating and inviting need the Play listing, so they're Android only. */
export const canRate = Platform.OS === 'android';

/** Opens Opero's Play Store page (the app if installed, otherwise the website). */
export async function openStoreListing(): Promise<void> {
  try {
    await Linking.openURL(`market://details?id=${PLAY_PACKAGE}`);
  } catch {
    await Linking.openURL(PLAY_URL);
  }
}

export function sendFeedback(subject = 'Opero feedback'): Promise<void> {
  return Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`);
}

/** Shares a plain invite link. No rewards or tracking (a referral program needs a server). */
export async function inviteFriend(businessName?: string | null): Promise<void> {
  const from = businessName?.trim() ? ` — ${businessName.trim()}` : '';
  await Share.share({ message: `I make my quotes and invoices with Opero: say it once, send it on WhatsApp, get paid faster. It's free to start: ${PLAY_URL}${from}` });
}

const DAY = 86_400_000;

/**
 * Decides whether to ask for a rating: once the 3rd invoice is fully paid (a real success),
 * at most twice ever and 60+ days apart. Nothing is rewarded or gated.
 */
export function shouldAskForRating(state: { asked: number; lastAskedAt: string | null }, paidInvoices: number, now = Date.now()): boolean {
  if (!canRate || paidInvoices < 3 || state.asked >= 2) return false;
  return !state.lastAskedAt || now - Date.parse(state.lastAskedAt) > 60 * DAY;
}

/**
 * Called after a payment is recorded. Uses Google Play's own in-app review card when the build
 * has it (no question before it, as Play requires; Play decides whether it shows). Older builds
 * get the honest rate-or-feedback choice instead.
 */
export async function maybeAskForRating(db: Db, workspaceId: string, today: LocalDate): Promise<void> {
  const settings = await getSettings(db);
  const paid = await listDocuments(db, workspaceId, { type: 'invoice', filter: 'paid', today });
  if (!shouldAskForRating(settings.ratePrompt, paid.length)) return;
  await setSetting(db, 'ratePrompt', { asked: settings.ratePrompt.asked + 1, lastAskedAt: new Date().toISOString() });
  try {
    const review = await import('expo-store-review');
    if (await review.isAvailableAsync()) {
      await review.requestReview();
      return;
    }
  } catch {
    // not in this build: fall through to the choice below
  }
  Alert.alert('How is Opero working for you?', 'A short review on Google Play helps other small businesses find Opero. Something not right? Tell us and we’ll fix it.', [
    { text: 'Not now', style: 'cancel' },
    { text: 'Send feedback', onPress: () => sendFeedback().catch(() => {}) },
    { text: 'Rate on Google Play', onPress: () => openStoreListing().catch(() => {}) },
  ]);
}
