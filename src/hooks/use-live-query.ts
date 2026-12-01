import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { onChange, type Table } from '@/db/events';

export interface LiveQuery<T> {
  data: T | undefined;
  error: Error | null;
  /** True until the first result arrives. Later refreshes keep showing the previous data. */
  loading: boolean;
  refresh: () => void;
}

/**
 * Runs `query` and re-runs it whenever one of `tables` is written. `deps` restarts the
 * query (e.g. a search string). Results from superseded runs are discarded.
 */
export function useLiveQuery<T>(query: () => Promise<T>, tables: Table[], deps: unknown[]): LiveQuery<T> {
  const [state, setState] = useState<{ data: T | undefined; error: Error | null }>({ data: undefined, error: null });
  const runId = useRef(0);
  const queryRef = useRef(query);
  useLayoutEffect(() => {
    queryRef.current = query;
  });

  const run = useCallback(() => {
    const id = ++runId.current;
    queryRef.current().then(
      (data) => {
        if (id === runId.current) setState({ data, error: null });
      },
      (e: unknown) => {
        if (id === runId.current) setState((s) => ({ data: s.data, error: e instanceof Error ? e : new Error(String(e)) }));
      },
    );
  }, []);

  const tableKey = tables.join(',');
  useEffect(() => {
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

  return { data: state.data, error: state.error, loading: state.data === undefined && !state.error, refresh: run };
}
