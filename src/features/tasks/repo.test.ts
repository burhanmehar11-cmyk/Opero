import { createCustomer, deleteCustomer } from '@/features/customers/repo';
import { createTestDb } from '@/test/node-db';
import { makeWorkspace } from '@/test/fixtures';

import { createTask, deleteTask, listTasks, setTaskNotificationId, setTaskStatus, snoozeTask, updateTask } from './repo';

const NOW = '2026-12-01T15:00:00.000Z';

async function setup() {
  const db = await createTestDb();
  const ws = await makeWorkspace(db);
  return { db, ws };
}

describe('tasks', () => {
  it('lists overdue, today and upcoming tasks', async () => {
    const { db, ws } = await setup();
    await createTask(db, ws.id, { title: 'Late', due_at: '2026-11-30T10:00:00Z' });
    await createTask(db, ws.id, { title: 'Later today', due_at: '2026-12-01T20:00:00Z' });
    await createTask(db, ws.id, { title: 'Next week', due_at: '2026-12-08T10:00:00Z' });
    await createTask(db, ws.id, { title: 'Someday' });
    const opts = { now: NOW, dayEnd: '2026-12-02T05:00:00.000Z' };
    expect((await listTasks(db, ws.id, 'overdue', opts)).map((t) => t.title)).toEqual(['Late']);
    expect((await listTasks(db, ws.id, 'today', opts)).map((t) => t.title)).toEqual(['Later today']);
    expect((await listTasks(db, ws.id, 'upcoming', opts)).map((t) => t.title)).toEqual(['Later today', 'Next week', 'Someday']);
  });

  it('completing a task removes it from overdue and returns its notification for cancelling', async () => {
    const { db, ws } = await setup();
    const t = await createTask(db, ws.id, { title: 'Call', due_at: '2026-11-30T10:00:00Z', reminder_at: '2026-11-30T09:00:00Z' });
    await setTaskNotificationId(db, t.id, 'notif-1');
    const r = await setTaskStatus(db, ws.id, t.id, 'done');
    expect(r.previousNotificationId).toBe('notif-1');
    expect(r.task.notification_id).toBeNull();
    expect(await listTasks(db, ws.id, 'overdue', { now: NOW })).toHaveLength(0);
    const reopened = await setTaskStatus(db, ws.id, t.id, 'open');
    expect(reopened.task.completed_at).toBeNull();
  });

  it('rejects a reminder after the due time', async () => {
    const { db, ws } = await setup();
    await expect(
      createTask(db, ws.id, { title: 'x', due_at: '2026-12-02T10:00:00Z', reminder_at: '2026-12-02T11:00:00Z' }),
    ).rejects.toThrow(/Reminder/);
  });

  it('editing returns the old notification id and clears it', async () => {
    const { db, ws } = await setup();
    const t = await createTask(db, ws.id, { title: 'x', due_at: '2026-12-02T10:00:00Z', reminder_at: '2026-12-02T10:00:00Z' });
    await setTaskNotificationId(db, t.id, 'n1');
    const r = await updateTask(db, ws.id, t.id, { title: 'y', due_at: '2026-12-03T10:00:00Z' });
    expect(r.previousNotificationId).toBe('n1');
    expect(r.task.notification_id).toBeNull();
    expect((await deleteTask(db, ws.id, t.id)).previousNotificationId).toBeNull();
  });

  it('snoozes keeping the reminder gap', async () => {
    const { db, ws } = await setup();
    const t = await createTask(db, ws.id, { title: 'x', due_at: '2026-12-01T16:00:00Z', reminder_at: '2026-12-01T15:30:00Z' });
    const r = await snoozeTask(db, ws.id, t.id, 60, new Date(NOW));
    expect(r.task.due_at).toBe('2026-12-01T17:00:00.000Z');
    expect(r.task.reminder_at).toBe('2026-12-01T16:30:00.000Z');
  });

  it('deleting a customer cascades their tasks and reports notifications to cancel', async () => {
    const { db, ws } = await setup();
    const c = await createCustomer(db, ws.id, { name: 'Sarah' });
    const t = await createTask(db, ws.id, { title: 'Call Sarah', customer_id: c.id });
    await setTaskNotificationId(db, t.id, 'n-sarah');
    const r = await deleteCustomer(db, ws.id, c.id);
    expect(r.cancelledNotificationIds).toEqual(['n-sarah']);
    expect(await listTasks(db, ws.id, 'all', { now: NOW })).toHaveLength(0);
  });
});
