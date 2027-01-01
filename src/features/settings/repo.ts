import { emitChange } from '@/db/events';
import type { Db } from '@/db/types';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface OnboardingDraft {
  name: string;
  businessType: string | null;
  currency: string;
  timezone: string;
  /** Logo picked during setup (already copied into app storage). */
  logoUri?: string | null;
}

export interface ExportRecord {
  at: string;
  customers: number;
  documents: number;
  tasks: number;
}

/** Opero Pro code entered on this phone and the server's last answer for it. */
export interface WebLicense {
  code: string;
  active: boolean;
  status: string;
  period: 'monthly' | 'annual' | null;
  validUntil: string | null;
  endsAt: string | null;
  subscriptionId: string;
  checkedAt: string;
}

/** Google Play / App Store subscription seen on this device at the last check. */
export interface StoreSubscription {
  productId: string;
  /** Base plan (Android), e.g. "monthly" or "yearly", when known. */
  planId: string | null;
  purchaseToken: string | null;
  autoRenewing: boolean;
  checkedAt: string;
}

export interface AppSettings {
  theme: ThemePreference;
  /** Reminder lead time for new tasks: -1 = no reminder, 0 = at due time, n = minutes before. */
  defaultReminderMinutes: number;
  /** Default due time (minutes after midnight) for tasks given a date but no time. */
  defaultDueMinutes: number;
  onboardingCompleted: boolean;
  /** Saved while setup is in progress so an interrupted setup resumes, never duplicates. */
  onboardingDraft: OnboardingDraft | null;
  storeAssistantHistory: boolean;
  /** Opero AI (Gemini via Opero's server). Off until the user turns it on. */
  aiEnabled: boolean;
  haptics: boolean;
  /** Paper size for PDFs. */
  paper: 'A4' | 'Letter';
  /** Amounts on PDFs: 'auto' drops ".00" when every amount is whole, 'always' keeps decimals, null = by currency (whole for PKR, INR…). */
  amountDecimals: 'auto' | 'always' | null;
  /** Last successful backup export (shown in Data & backup). */
  lastExport: ExportRecord | null;
  plan: 'free' | 'pro';
  webLicense: WebLicense | null;
  storeSubscription: StoreSubscription | null;
  /** Template and accent for new documents (D-047). Null accent = the template's own colour. */
  documentTemplate: string;
  documentAccent: string | null;
  /** Rating prompt: how many times asked, and when last. */
  ratePrompt: { asked: number; lastAskedAt: string | null };
  /** One-time tips already dismissed. */
  tipsSeen: string[];
  /** Local invoice due-date alerts, in days relative to the due date. Empty = off. */
  invoiceAlerts: number[];
  /** PDF language for new documents ('en' = English). */
  documentLanguage: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  defaultReminderMinutes: 0,
  defaultDueMinutes: 9 * 60,
  onboardingCompleted: false,
  onboardingDraft: null,
  storeAssistantHistory: true,
  aiEnabled: false,
  haptics: true,
  lastExport: null,
  paper: 'A4',
  amountDecimals: null,
  plan: 'free',
  webLicense: null,
  storeSubscription: null,
  documentTemplate: 'classic',
  documentAccent: null,
  ratePrompt: { asked: 0, lastAskedAt: null },
  tipsSeen: [],
  invoiceAlerts: [],
  documentLanguage: 'en',
};

export async function getSettings(db: Db): Promise<AppSettings> {
  const rows = await db.all<{ key: string; value: string }>('SELECT key, value FROM app_settings');
  const out: AppSettings = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (!(r.key in DEFAULT_SETTINGS)) continue;
    try {
      (out as unknown as Record<string, unknown>)[r.key] = JSON.parse(r.value);
    } catch {
      // ignore corrupt values, keep default
    }
  }
  return out;
}

export async function setSetting<K extends keyof AppSettings>(db: Db, key: K, value: AppSettings[K]): Promise<void> {
  await db.run(
    'INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, JSON.stringify(value)],
  );
  emitChange('app_settings');
}
