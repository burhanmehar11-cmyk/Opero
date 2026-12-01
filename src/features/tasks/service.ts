import type { Db } from '@/db/types';
import { cancelReminder, scheduleReminder } from '@/features/notifications/reminders';

import { createTask, deleteTask, setTaskStatus, snoozeTask, updateTask, type TaskInput } from './repo';

/** Task operations that keep OS reminders in sync with the database. */
export async function createTaskWithReminder(db: Db, workspaceId: string, input: TaskInput) {
  const task = await createTask(db, workspaceId, input);
  const scheduled = await scheduleReminder(db, task);
  return { task, scheduled: !!scheduled };
}

export async function updateTaskWithReminder(db: Db, workspaceId: string, id: string, input: TaskInput) {
  const { task, previousNotificationId } = await updateTask(db, workspaceId, id, input);
  await cancelReminder(previousNotificationId);
  const scheduled = await scheduleReminder(db, task);
  return { task, scheduled: !!scheduled };
}

export async function completeTask(db: Db, workspaceId: string, id: string, done: boolean) {
  const { task, previousNotificationId } = await setTaskStatus(db, workspaceId, id, done ? 'done' : 'open');
  await cancelReminder(previousNotificationId);
  if (!done) await scheduleReminder(db, task);
  return task;
}

export async function snooze(db: Db, workspaceId: string, id: string, minutes: number) {
  const { task, previousNotificationId } = await snoozeTask(db, workspaceId, id, minutes);
  await cancelReminder(previousNotificationId);
  await scheduleReminder(db, task);
  return task;
}

export async function removeTask(db: Db, workspaceId: string, id: string) {
  const { previousNotificationId } = await deleteTask(db, workspaceId, id);
  await cancelReminder(previousNotificationId);
}
