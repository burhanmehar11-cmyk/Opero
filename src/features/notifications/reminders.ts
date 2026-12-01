import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Db } from '@/db/types';
import { futureReminders, setTaskNotificationId, type Task } from '@/features/tasks/repo';

/**
 * Local reminders only — nothing leaves the device. Delivery timing is best-effort: the OS
 * may delay or drop notifications (battery savers, Focus modes, denied permission), so the
 * app never promises exact delivery and always shows due tasks in-app as well.
 */

export const REMINDER_CHANNEL = 'reminders';

/** Call once at startup: show reminders as banners while the app is open. */
export function initNotifications(): void {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Notifications unavailable in this environment.
  }
}

export type PermissionState = 'granted' | 'denied' | 'undetermined';

export async function reminderPermission(): Promise<PermissionState> {
  try {
    const p = await Notifications.getPermissionsAsync();
    // eslint-disable-next-line import/namespace -- enum is re-exported via `export *`, which the lint resolver can't follow
    if (p.granted || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return 'granted';
    return p.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'denied';
  }
}

export async function requestReminderPermission(): Promise<PermissionState> {
  await ensureChannel();
  try {
    const p = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
    return p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'denied';
  }
}

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
    name: 'Task reminders',
    // eslint-disable-next-line import/namespace -- see above
    importance: Notifications.AndroidImportance.HIGH,
    description: 'Reminders you set on tasks in Opero',
  });
}

export async function cancelReminder(notificationId: string | null | undefined): Promise<void> {
  if (!notificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // Already fired or removed — nothing to do.
  }
}

/**
 * Schedules (or re-schedules) a task's reminder. Returns the notification id, or null when
 * there is nothing to schedule or permission is not granted. Never throws.
 */
export async function scheduleReminder(db: Db, task: Pick<Task, 'id' | 'title' | 'reminder_at' | 'status' | 'notification_id'>, body?: string): Promise<string | null> {
  await cancelReminder(task.notification_id);
  if (task.status !== 'open' || !task.reminder_at) {
    await setTaskNotificationId(db, task.id, null);
    return null;
  }
  const at = new Date(task.reminder_at);
  if (at.getTime() <= Date.now()) {
    await setTaskNotificationId(db, task.id, null);
    return null;
  }
  if ((await reminderPermission()) !== 'granted') {
    await setTaskNotificationId(db, task.id, null);
    return null;
  }
  try {
    await ensureChannel();
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: task.title,
        body: body ?? 'Reminder from Opero',
        data: { url: `/tasks/${task.id}` },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: REMINDER_CHANNEL },
    });
    await setTaskNotificationId(db, task.id, id);
    return id;
  } catch {
    await setTaskNotificationId(db, task.id, null);
    return null;
  }
}

/**
 * Makes the OS schedule match the database: re-creates missing reminders (after restore,
 * reinstall or a permission grant) and removes orphans. Safe to run on every launch.
 */
export async function reconcileReminders(db: Db, workspaceId: string): Promise<void> {
  if ((await reminderPermission()) !== 'granted') return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const scheduledIds = new Set(scheduled.map((n) => n.identifier));
    const tasks = await futureReminders(db, workspaceId, new Date().toISOString());
    const wanted = new Set<string>();
    for (const t of tasks) {
      if (t.notification_id && scheduledIds.has(t.notification_id)) {
        wanted.add(t.notification_id);
        continue;
      }
      const id = await scheduleReminder(db, { ...t, notification_id: null });
      if (id) wanted.add(id);
    }
    for (const n of scheduled) {
      const url = (n.content.data as { url?: string } | undefined)?.url;
      if (url?.startsWith('/tasks/') && !wanted.has(n.identifier)) await cancelReminder(n.identifier);
    }
  } catch {
    // Reconciliation is best-effort.
  }
}

export async function cancelAllReminders(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // ignore
  }
}
