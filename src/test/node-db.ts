/**
 * Test-only Db implementation backed by Node's built-in SQLite (node:sqlite), so
 * repository tests exercise the real schema, constraints and transactions.
 */
import { migrate } from '@/db/migrate';
import type { Db, SqlValue } from '@/db/types';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');

export async function createTestDb(): Promise<Db> {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON');
  let depth = 0;
  const db: Db = {
    exec: async (sql) => {
      raw.exec(sql);
    },
    run: async (sql, params: SqlValue[] = []) => {
      const r = raw.prepare(sql).run(...params);
      return { changes: Number(r.changes) };
    },
    get: async <T,>(sql: string, params: SqlValue[] = []) =>
      ((raw.prepare(sql).get(...params) as T | undefined) ?? null),
    all: async <T,>(sql: string, params: SqlValue[] = []) => raw.prepare(sql).all(...params) as T[],
    transaction: async (fn) => {
      if (depth > 0) return fn(db);
      depth++;
      raw.exec('BEGIN IMMEDIATE');
      try {
        const result = await fn(db);
        raw.exec('COMMIT');
        return result;
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      } finally {
        depth--;
      }
    },
  };
  await migrate(db);
  return db;
}
