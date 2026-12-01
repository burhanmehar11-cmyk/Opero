import { addNote, createCustomer } from '@/features/customers/repo';
import { createDraft, getDocument, issueDocument, recordPayment } from '@/features/documents/repo';
import { createTask, setTaskNotificationId } from '@/features/tasks/repo';
import { getWorkspace } from '@/features/workspace/repo';
import { createTestDb } from '@/test/node-db';
import { makeWorkspace, TODAY } from '@/test/fixtures';

import { eraseAllData, exportBackup, readBackup, restoreBackup } from './backup';

async function seeded() {
  const db = await createTestDb();
  const ws = await makeWorkspace(db);
  const c = await createCustomer(db, ws.id, { name: 'Sarah Lee', email: 'sarah@example.com' });
  await addNote(db, ws.id, c.id, 'Prefers mornings');
  const inv = await createDraft(db, ws, { type: 'invoice', customerId: c.id, items: [{ description: 'Work', quantity_milli: 1500, unit_price_minor: 12345 }] }, { today: TODAY });
  await issueDocument(db, ws, inv);
  await recordPayment(db, ws.id, inv, { amount_minor: 1000, paid_on: TODAY, method: 'Bank' });
  const t = await createTask(db, ws.id, { title: 'Call', customer_id: c.id, due_at: '2026-12-05T10:00:00Z', reminder_at: '2026-12-05T09:00:00Z' });
  await setTaskNotificationId(db, t.id, 'device-specific');
  return { db, ws, inv };
}

describe('backup', () => {
  it('round-trips IDs, amounts, statuses and relationships', async () => {
    const { db, inv } = await seeded();
    const backup = await exportBackup(db, 'test');
    const json = JSON.stringify(backup);
    const target = await createTestDb();
    const { backup: parsed, summary } = readBackup(json);
    expect(summary).toMatchObject({ workspaceName: 'Northlight Studio', customers: 1, documents: 1, tasks: 1 });
    await restoreBackup(target, parsed);
    const doc = (await getDocument(target, inv))!;
    expect(doc).toMatchObject({ number: 'INV-0001', status: 'issued', total_minor: 18518, paid_minor: 1000 });
    expect(doc.items[0]).toMatchObject({ quantity_milli: 1500, unit_price_minor: 12345 });
    const tasks = await target.all<{ notification_id: string | null }>('SELECT notification_id FROM tasks');
    expect(tasks[0]?.notification_id).toBeNull();
    // Numbering continues after restore.
    expect((await getWorkspace(target))?.name).toBe('Northlight Studio');
    const counter = await target.get<{ next_number: number }>("SELECT next_number FROM document_counters WHERE type = 'invoice'");
    expect(counter?.next_number).toBe(2);
  });

  it('rejects invalid backups without touching current data', async () => {
    const { db } = await seeded();
    expect(() => readBackup('nope')).toThrow(/not JSON/);
    expect(() => readBackup(JSON.stringify({ format: 'other' }))).toThrow(/not a valid Opero backup/);
    const good = await exportBackup(db, 'test');
    const broken = structuredClone(good);
    broken.data.documents[0]!.customer_id = '00000000-0000-4000-8000-000000000000';
    const target = await createTestDb();
    await makeWorkspace(target, { name: 'Keep me' });
    await expect(restoreBackup(target, readBackup(JSON.stringify(broken)).backup)).rejects.toThrow(/inconsistent|missing/);
    expect((await getWorkspace(target))?.name).toBe('Keep me');
  });

  it('erases everything', async () => {
    const { db } = await seeded();
    await eraseAllData(db);
    expect(await getWorkspace(db)).toBeNull();
    expect(await db.all('SELECT * FROM customers')).toHaveLength(0);
  });
});
