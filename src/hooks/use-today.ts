import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { todayLocal, type LocalDate } from '@/lib/dates';
import { useWorkspace } from '@/providers/workspace-provider';

/** Today's date in the workspace time zone; refreshes when the app returns to foreground. */
export function useToday(): LocalDate {
  const ws = useWorkspace();
  const [today, setToday] = useState(() => todayLocal(ws.timezone));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setToday(todayLocal(ws.timezone));
    });
    const t = setInterval(() => setToday(todayLocal(ws.timezone)), 60_000);
    return () => {
      sub.remove();
      clearInterval(t);
    };
  }, [ws.timezone]);
  return today;
}
