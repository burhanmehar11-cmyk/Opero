import { CONNECTION_PRAGMAS, MIGRATIONS } from './schema';
import type { Db } from './types';

/** Applies pending migrations. Each migration is atomic; user_version tracks progress. */
export async function migrate(db: Db): Promise<number> {
  await db.exec(CONNECTION_PRAGMAS);
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  if (version > MIGRATIONS.length) {
    throw new Error(
      `Database schema v${version} is newer than this app (v${MIGRATIONS.length}). Update Opero to continue.`,
    );
  }
  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version]!;
    const next = version + 1;
    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.exec(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
  return version;
}
