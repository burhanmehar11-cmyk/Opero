import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { Group } from '@/components/section';
import { Screen } from '@/components/screen';
import { FilterChips } from '@/components/segmented';
import { EmptyState, LoadingState } from '@/components/states';
import { TaskRow } from '@/components/task-row';
import { Text } from '@/components/text';
import { listTasks, type TaskFilter } from '@/features/tasks/repo';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';

type View = Extract<TaskFilter, 'open' | 'overdue' | 'upcoming' | 'done'>;

export default function Tasks() {
  const db = useDb();
  const ws = useWorkspace();
  const [view, setView] = useState<View>('open');
  const q = useLiveQuery(
    async () => {
      const now = new Date().toISOString();
      const [open, overdue, done] = await Promise.all([
        listTasks(db, ws.id, 'open', { now }),
        listTasks(db, ws.id, 'overdue', { now }),
        listTasks(db, ws.id, 'done', { now, limit: 100 }),
      ]);
      const upcoming = open.filter((t) => !t.due_at || t.due_at >= now);
      return { open, overdue, upcoming, done };
    },
    ['tasks', 'customers'],
    [db, ws.id],
  );
  const list = q.data?.[view] ?? [];
  const empty: Record<View, [string, string]> = {
    open: ['All clear', 'No open tasks. Add one, or capture “Remind me to call John tomorrow at 9”.'],
    overdue: ['Nothing overdue', 'You are on top of things.'],
    upcoming: ['Nothing scheduled', 'Tasks with future due dates show up here.'],
    done: ['No completed tasks yet', 'Completed tasks appear here.'],
  };

  return (
    <Screen>
      <Stack.Screen options={{ headerRight: () => (
        <Pressable accessibilityRole="button" accessibilityLabel="New task" onPress={() => router.push('/tasks/edit')} hitSlop={10}>
          <Text variant="bodyStrong" color="primary">New</Text>
        </Pressable>
      ) }} />
      <FilterChips
        value={view}
        onChange={setView}
        options={[
          { value: 'open', label: 'Open', count: q.data?.open.length },
          { value: 'overdue', label: 'Overdue', count: q.data?.overdue.length },
          { value: 'upcoming', label: 'Upcoming', count: q.data?.upcoming.length },
          { value: 'done', label: 'Done' },
        ]}
      />
      {q.loading ? <LoadingState /> : list.length ? (
        <Group>{list.map((t) => <TaskRow key={t.id} task={t} />)}</Group>
      ) : (
        <EmptyState icon="checkmark-done-outline" title={empty[view][0]} message={empty[view][1]} action={view === 'open' ? 'New task' : undefined} onAction={() => router.push('/tasks/edit')} />
      )}
    </Screen>
  );
}
