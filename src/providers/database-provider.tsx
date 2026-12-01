import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { openDatabase } from '@/db/client';
import type { Db } from '@/db/types';

export const DbContext = createContext<Db | null>(null);

export function DatabaseProvider({ children, fallback, onError }: { children: ReactNode; fallback: ReactNode; onError: (e: Error) => ReactNode }) {
  const [db, setDb] = useState<Db | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;
    openDatabase()
      .then((d) => !cancelled && setDb(d))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e : new Error(String(e))));
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <>{onError(error)}</>;
  if (!db) return <>{fallback}</>;
  return <DbContext.Provider value={db}>{children}</DbContext.Provider>;
}

export function useDb(): Db {
  const db = useContext(DbContext);
  if (!db) throw new Error('useDb must be used inside <DatabaseProvider>');
  return db;
}
