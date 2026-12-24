import { File } from 'expo-file-system';
import { requireOptionalNativeModule } from 'expo-modules-core';
import * as Sharing from 'expo-sharing';
import { Linking, Platform, Share, TurboModuleRegistry } from 'react-native';

import { internationalDigits } from './message';

/**
 * Hands a quote or invoice to another app. Opero never sends anything itself: each target
 * opens the user's own app with the PDF and message filled in, and the user presses Send.
 *
 * Android builds with the native modules (react-native-share, expo-mail-composer) attach the
 * PDF to WhatsApp, Telegram and email. Elsewhere (Expo Go, iOS) the same targets fall back to
 * links that carry the message only, and the screen says so.
 */
export type SendTarget = 'whatsapp' | 'whatsapp_business' | 'email' | 'telegram' | 'sms' | 'more';

export const SEND_TARGETS: SendTarget[] = ['whatsapp', 'whatsapp_business', 'email', 'telegram', 'sms', 'more'];

const PACKAGE: Partial<Record<SendTarget, string>> = {
  whatsapp: 'com.whatsapp',
  whatsapp_business: 'com.whatsapp.w4b',
  telegram: 'org.telegram.messenger',
};

export const TARGET_LABEL: Record<SendTarget, string> = {
  whatsapp: 'WhatsApp',
  whatsapp_business: 'WhatsApp Business',
  email: 'Email',
  telegram: 'Telegram',
  sms: 'Text message',
  more: 'Slack & more apps',
};

type RNShareModule = typeof import('react-native-share').default;
type MailModule = typeof import('expo-mail-composer');

let shareMod: RNShareModule | null | undefined;
function rnShare(): RNShareModule | null {
  if (shareMod !== undefined) return shareMod;
  shareMod = null;
  if (Platform.OS !== 'android' || !TurboModuleRegistry.get('RNShare')) return null;
  try {
    // Loaded lazily: its native spec is required at import time.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    shareMod = (require('react-native-share') as { default: RNShareModule }).default;
  } catch {
    shareMod = null;
  }
  return shareMod;
}

let mailMod: MailModule | null | undefined;
function mail(): MailModule | null {
  if (mailMod !== undefined) return mailMod;
  mailMod = null;
  if (!requireOptionalNativeModule('ExpoMailComposer')) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mailMod = require('expo-mail-composer') as MailModule;
  } catch {
    mailMod = null;
  }
  return mailMod;
}

/** True when this build can attach the PDF directly to chat apps and email. */
export function canAttachPdf(): boolean {
  return rnShare() !== null;
}

/**
 * Targets to show, in order. Chat apps appear only when installed (Android build); in Expo
 * Go/iOS WhatsApp is offered as a link (message only) and Telegram is left out.
 */
export async function availableTargets(): Promise<SendTarget[]> {
  const share = rnShare();
  const out: SendTarget[] = [];
  for (const t of SEND_TARGETS) {
    const pkg = PACKAGE[t];
    if (!pkg) {
      out.push(t);
      continue;
    }
    if (share) {
      try {
        if ((await share.isPackageInstalled(pkg)).isInstalled) out.push(t);
      } catch {
        // not visible → not listed
      }
    } else if (t === 'whatsapp') {
      out.push(t);
    }
  }
  return out;
}

export interface SendFile {
  uri: string;
  mime: 'application/pdf' | 'image/png';
}

const UTI: Record<SendFile['mime'], string> = { 'application/pdf': 'com.adobe.pdf', 'image/png': 'public.png' };

export interface SendPayload {
  /** Creates the PDF or image on demand (file:// uri in the cache directory). */
  makeFile: () => Promise<SendFile>;
  message: string;
  subject: string;
  phone: string | null;
  email: string | null;
}

export type SendOutcome = 'opened' | 'cancelled' | 'unavailable';

const removeLater = (uri: string) => {
  // Give the receiving app time to copy the file, then tidy the cache. Re-sending regenerates it.
  setTimeout(() => {
    try {
      new File(uri).delete();
    } catch {
      // already gone
    }
  }, 10 * 60 * 1000);
};

export async function sendVia(target: SendTarget, p: SendPayload): Promise<SendOutcome> {
  const share = rnShare();

  if (target === 'sms') {
    const to = (p.phone ?? '').replace(/[^\d+]/g, '');
    const url = `sms:${to}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(p.message)}`;
    await Linking.openURL(url);
    return 'opened';
  }

  if (target === 'email') {
    const m = mail();
    if (m && (await m.isAvailableAsync())) {
      const { uri } = await p.makeFile();
      await m.composeAsync({ recipients: p.email ? [p.email] : [], subject: p.subject, body: p.message, attachments: [uri] });
      removeLater(uri);
      return 'opened';
    }
    const url = `mailto:${encodeURIComponent(p.email ?? '')}?subject=${encodeURIComponent(p.subject)}&body=${encodeURIComponent(p.message)}`;
    if (!(await Linking.canOpenURL(url))) return 'unavailable';
    await Linking.openURL(url);
    return 'opened';
  }

  if (target === 'more') {
    const { uri, mime } = await p.makeFile();
    if (share) {
      try {
        await share.open({ url: uri, type: mime, message: p.message, subject: p.subject, title: p.subject, failOnCancel: true });
      } catch {
        return 'cancelled';
      } finally {
        removeLater(uri);
      }
      return 'opened';
    }
    if (!(await Sharing.isAvailableAsync())) {
      const r = await Share.share({ message: p.message });
      return r.action === Share.dismissedAction ? 'cancelled' : 'opened';
    }
    await Sharing.shareAsync(uri, { mimeType: mime, UTI: UTI[mime], dialogTitle: p.subject });
    removeLater(uri);
    return 'opened';
  }

  // WhatsApp, WhatsApp Business, Telegram
  const digits = internationalDigits(p.phone);
  if (share) {
    const social = target === 'telegram' ? share.Social.TELEGRAM : target === 'whatsapp_business' ? share.Social.WHATSAPPBUSINESS : share.Social.WHATSAPP;
    const { uri, mime } = await p.makeFile();
    const options = {
      social,
      url: uri,
      type: mime,
      message: p.message,
      // Opens the customer's chat directly when the number has a country code.
      ...(digits && target !== 'telegram' ? { whatsAppNumber: digits } : {}),
    };
    await share.shareSingle(options as Parameters<RNShareModule['shareSingle']>[0]);
    removeLater(uri);
    return 'opened';
  }
  if (target === 'telegram') return 'unavailable';
  await Linking.openURL(`https://wa.me/${digits ?? ''}?text=${encodeURIComponent(p.message)}`);
  return 'opened';
}
