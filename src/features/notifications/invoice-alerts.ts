import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Db } from '@/db/types';
import { deriveState, listDocuments, type DocumentListItem } from '@/features/documents/repo';
import { getSettings } from '@/features/settings/repo';
import type { Workspace } from '@/features/workspace/repo';
import { addDaysLocal, parseLocalDate, todayLocal, zonedInstant, type LocalDate } from '@/lib/dates';
import { formatCode } from '@/lib/money';

import { reminderPermission } from './reminders';

/**
 * Local alerts about your own open invoices (nothing is sent to the customer). Days are
 * relative to the due date: −5 = five days before, 0 = on the day, 1 = a day overdue.
 */
export const INVOICE_ALERT_OPTIONS = [
  { offset: -5, label: '5 days before due date' },
  { offset: -3, label: '3 days before due date' },
  { offset: -1, label: '1 day before due date' },
  { offset: 0, label: 'On the due date' },
  { offset: 1, label: '1 day overdue' },
] as const;
export const DEFAULT_INVOICE_ALERTS = [-3, 0, 1];
export const INVOICE_CHANNEL = 'invoice-due';
const KIND = 'invoice-due';
const MAX = 40; // stay far below the OS limit on scheduled notifications
const AT_MINUTES = 9 * 60; // 9:00 in the workspace time zone

export interface PlannedAlert { at: Date; title: string; body: string; url: string }

export function planInvoiceAlerts(
  invoices: DocumentListItem[],
  offsets: number[],
  opts: { timezone: string; locale: string; now: Date },
): PlannedAlert[] {
  const today = todayLocal(opts.timezone, opts.now);
  const out: PlannedAlert[] = [];
  for (const d of invoices) {
    if (d.type !== 'invoice' || !d.due_date) continue;
    const s = deriveState(d, today);
    if (!s.isOpen) continue;
    for (const off of offsets) {
      const day: LocalDate = addDaysLocal(d.due_date, off);
      const { year, month, day: dd } = parseLocalDate(day);
      const at = zonedInstant(opts.timezone, year, month, dd, Math.floor(AT_MINUTES / 60), AT_MINUTES % 60);
      if (at.getTime() <= opts.now.getTime()) continue;
      const who = d.customer_name ? ` for ${d.customer_name}` : '';
      const when = off < 0 ? `is due in ${-off} day${off === -1 ? '' : 's'}` : off === 0 ? 'is due today' : `is ${off} day${off === 1 ? '' : 's'} overdue`;
      out.push({
        at,
        title: `${d.number ?? 'Invoice'}${who} ${when}`,
        body: `${formatCode(s.balance, d.currency, opts.locale)} still to be paid. Open it to send a reminder or record a payment.`,
        url: `/documents/${d.id}`,
      });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX);
}

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(INVOICE_CHANNEL, {
    name: 'Invoice due dates',
    // eslint-disable-next-line import/namespace -- enum is re-exported via `export *`
    importance: Notifications.AndroidImportance.DEFAULT,
    description: 'Alerts about your own invoices that are due or overdue',
  });
}

/** Replaces all scheduled invoice alerts with the current plan. Best-effort; never throws. */
export async function reconcileInvoiceAlerts(db: Db, ws: Workspace, now = new Date()): Promise<number> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of scheduled) {
      if ((n.content.data as { kind?: string } | undefined)?.kind === KIND) await Notifications.cancelScheduledNotificationAsync(n.identifier);
    }
    const settings = await getSettings(db);
    if (!settings.invoiceAlerts.length || (await reminderPermission()) !== 'granted') return 0;
    const invoices = await listDocuments(db, ws.id, { type: 'invoice', today: todayLocal(ws.timezone, now) });
    const plan = planInvoiceAlerts(invoices, settings.invoiceAlerts, { timezone: ws.timezone, locale: ws.locale, now });
    await ensureChannel();
    for (const p of plan) {
      await Notifications.scheduleNotificationAsync({
        content: { title: p.title, body: p.body, data: { url: p.url, kind: KIND } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at, channelId: INVOICE_CHANNEL },
      });
    }
    return plan.length;
  } catch {
    return 0;
  }
}
