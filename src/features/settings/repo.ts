import { emitChange } from '@/db/events';
import type { Db } from '@/db/types';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface AppSettings {
  theme: ThemePreference;
  /** Days before due to suggest a reminder for new tasks without a time. */
  defaultReminderMinutes: number;
  onboardingCompleted: boolean;
  storeAssistantHistory: boolean;
  plan: 'free' | 'pro';
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  defaultReminderMinutes: 0,
  onboardingCompleted: false,
  storeAssistantHistory: true,
  plan: 'free',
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
