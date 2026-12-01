import * as SQLite from 'expo-sqlite';

import { migrate } from './migrate';
import type { Db, SqlValue } from './types';

export const DATABASE_NAME = 'opero.db';

type Executor = Pick<SQLite.SQLiteDatabase, 'execAsync' | 'runAsync' | 'getFirstAsync' | 'getAllAsync'>;

function wrap(conn: Executor, root: SQLite.SQLiteDatabase | null): Db {
  const self: Db = {
    exec: (sql) => conn.execAsync(sql),
    run: async (sql, params: SqlValue[] = []) => {
      const r = await conn.runAsync(sql, params);
      return { changes: r.changes };
    },
    get: (sql, params: SqlValue[] = []) => conn.getFirstAsync(sql, params),
    all: (sql, params: SqlValue[] = []) => conn.getAllAsync(sql, params),
    transaction: async <T,>(fn: (tx: Db) => Promise<T>): Promise<T> => {
      // Already inside a transaction: reuse it.
      if (!root) return fn(self);
      let result!: T;
      await root.withExclusiveTransactionAsync(async (txn) => {
        await txn.execAsync('PRAGMA foreign_keys = ON');
        result = await fn(wrap(txn, null));
      });
      return result;
    },
  };
  return self;
}

let opening: Promise<Db> | null = null;

/** Opens (once) and migrates the on-device database. */
export function openDatabase(): Promise<Db> {
  if (!opening) {
    opening = (async () => {
      const raw = await SQLite.openDatabaseAsync(DATABASE_NAME);
      await raw.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
      const db = wrap(raw, raw);
      await migrate(db);
      return db;
    })().catch((e) => {
      opening = null;
      throw e;
    });
  }
  return opening;
}
