import { createTestDb } from '@/test/node-db';
import { SCHEMA_VERSION } from './schema';

describe('migrations', () => {
  it('migrates an empty database to the latest version', async () => {
    const db = await createTestDb();
    const row = await db.get<{ user_version: number }>('PRAGMA user_version');
    expect(row?.user_version).toBe(SCHEMA_VERSION);
    const tables = await db.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name",
    );
    expect(tables.map((t) => t.name)).toEqual(
      expect.arrayContaining(['customers', 'documents', 'document_items', 'tasks', 'payment_records']),
    );
  });

  it('enforces foreign keys', async () => {
    const db = await createTestDb();
    await expect(
      db.run(
        "INSERT INTO customers (id, workspace_id, name, created_at, updated_at) VALUES ('c', 'missing', 'X', '', '')",
      ),
    ).rejects.toThrow(/FOREIGN KEY/);
  });

  it('rolls back a failed transaction', async () => {
    const db = await createTestDb();
    await expect(
      db.transaction(async (tx) => {
        await tx.run("INSERT INTO app_settings (key, value) VALUES ('a', '1')");
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await db.get("SELECT * FROM app_settings WHERE key = 'a'")).toBeNull();
  });
});
