import { useCallback, useRef, useState } from 'react';

import { showError } from '@/lib/confirm';

/**
 * Wraps an async handler: ignores re-entrant taps while running, exposes `busy`, and shows
 * a native error alert on failure. Returns the handler's result or undefined on failure.
 */
export function useAction<A extends unknown[], R>(fn: (...args: A) => Promise<R>, errorTitle?: string) {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const run = useCallback(
    async (...args: A): Promise<R | undefined> => {
      if (running.current) return undefined;
      running.current = true;
      setBusy(true);
      try {
        return await fn(...args);
      } catch (e) {
        showError(e, errorTitle);
        return undefined;
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    [fn, errorTitle],
  );
  return [run, busy] as const;
}
