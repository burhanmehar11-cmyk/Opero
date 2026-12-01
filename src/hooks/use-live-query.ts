import { useCallback, useEffect, useRef, useState } from 'react';

import { onChange, type Table } from '@/db/events';

export interface LiveQuery<T> {
  data: T | undefined;
  error: Error | null;
  loading: boolean;
  refresh: () => void;
}

/**
 * Runs `query` and re-runs it whenever one of `tables` is written. `deps` restarts the
 * query (e.g. a search string). Stale results from superseded runs are discarded.
 */
export function useLiveQuery<T>(query: () => Promise<T>, tables: Table[], deps: unknown[]): LiveQuery<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);
  const runId = useRef(0);
  const queryRef = useRef(query);
  queryRef.current = query;

  const run = useCallback(() => {
    const id = ++runId.current;
    queryRef
      .current()
      .then((r) => {
        if (id === runId.current) {
          setData(r);
          setError(null);
        }
      })
      .catch((e: unknown) => {
        if (id === runId.current) setError(e instanceof Error ? e : new Error(String(e)));
      })
      .finally(() => {
        if (id === runId.current) setLoading(false);
      });
  }, []);

  const tableKey = tables.join(',');
  useEffect(() => {
    setLoading(true);
    run();
    const watched = new Set(tableKey.split(',') as Table[]);
    return onChange((changed) => {
      for (const t of changed) {
        if (watched.has(t)) {
          run();
          return;
        }
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, tableKey, ...deps]);

  return { data, error, loading, refresh: run };
}
