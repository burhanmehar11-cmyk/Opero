import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ListRow } from '@/components/list-row';
import { Group } from '@/components/section';
import { Screen } from '@/components/screen';
import { EmptyState, LoadingState } from '@/components/states';
import { Tag } from '@/components/status-pill';
import { Text } from '@/components/text';
import { getTask } from '@/features/tasks/repo';
import { completeTask, removeTask, snooze } from '@/features/tasks/service';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { confirm } from '@/lib/confirm';
import { formatInstant } from '@/lib/dates';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

export default function TaskDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const q = useLiveQuery(async () => {
    const t = await getTask(db, id);
    if (!t || t.workspace_id !== ws.id) return null;
    const doc = t.document_id ? await db.get<{ type: string; number: string | null }>('SELECT type, number FROM documents WHERE id = ?', [t.document_id]) : null;
    return { t, doc };
  }, ['tasks', 'documents', 'customers'], [db, id, ws.id]);

  const [toggle, toggling] = useAction(async () => {
    if (q.data) await completeTask(db, ws.id, id, q.data.t.status !== 'done');
  });
  const [doSnooze] = useAction(async (minutes: number) => {
    await snooze(db, ws.id, id, minutes);
  });
  const [remove] = useAction(async () => {
    if (!(await confirm({ title: 'Delete this task?', message: 'Its reminder will be cancelled.', confirmLabel: 'Delete', destructive: true }))) return;
    await removeTask(db, ws.id, id);
    router.back();
  });

  if (q.loading) return <LoadingState />;
  if (!q.data) return <Screen><EmptyState icon="checkbox-outline" title="Task not found" message="It may have been deleted." action="Back" onAction={() => router.back()} /></Screen>;
  const { t, doc } = q.data;
  const done = t.status === 'done';
  const overdue = !done && !!t.due_at && t.due_at < new Date().toISOString();
  const fmt = (iso: string) => formatInstant(iso, ws.timezone, ws.locale, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });

  return (
    <Screen footer={
      <>
        <Button title={done ? 'Reopen task' : 'Mark complete'} icon={done ? 'refresh' : 'checkmark'} size="lg" fullWidth loading={toggling} onPress={toggle} />
      </>
    }>
      <Stack.Screen options={{ headerRight: () => (
        <Pressable accessibilityRole="button" accessibilityLabel="Edit task" onPress={() => router.push({ pathname: '/tasks/edit', params: { id } })} hitSlop={10}>
          <Text variant="bodyStrong" color="primary">Edit</Text>
        </Pressable>
      ) }} />
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {done ? <Tag label="Completed" tone="success" bg="successSoft" /> : overdue ? <Tag label="Overdue" tone="danger" bg="dangerSoft" /> : <Tag label="Open" tone="info" bg="infoSoft" />}
          {t.priority !== 'normal' ? <Tag label={`${t.priority === 'high' ? 'High' : 'Low'} priority`} tone={t.priority === 'high' ? 'warning' : 'textMuted'} bg={t.priority === 'high' ? 'warningSoft' : 'surfaceSunken'} /> : null}
        </View>
        <Text variant="title" accessibilityRole="header" style={done && { textDecorationLine: 'line-through' }}>{t.title}</Text>
      </View>
      <Group>
        <ListRow icon="calendar-outline" title={t.due_at ? fmt(t.due_at) : 'No due date'} subtitle="Due" />
        <ListRow icon="notifications-outline" title={t.reminder_at ? fmt(t.reminder_at) : 'No reminder'} subtitle={t.reminder_at ? (t.notification_id ? 'Reminder scheduled on this device' : done ? 'Reminder cancelled' : 'Not scheduled — check notification permission') : 'Reminder'} />
        {t.customer_id ? <ListRow icon="person-outline" title={t.customer_name ?? 'Customer'} subtitle="Customer" onPress={() => router.push(`/customers/${t.customer_id}`)} /> : null}
        {t.document_id && doc ? <ListRow icon="document-text-outline" title={`${doc.type === 'quote' ? 'Quote' : 'Invoice'} ${doc.number ?? '(draft)'}`} subtitle="Linked document" onPress={() => router.push(`/documents/${t.document_id}`)} /> : null}
      </Group>
      {t.notes ? <Card><Text variant="body">{t.notes}</Text></Card> : null}
      {!done ? (
        <View style={{ gap: space.sm }}>
          <Text variant="overline" color="textMuted">Snooze</Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button title="1 hour" variant="secondary" size="sm" style={{ flex: 1 }} onPress={() => doSnooze(60)} />
            <Button title="Tomorrow" variant="secondary" size="sm" style={{ flex: 1 }} onPress={() => doSnooze(24 * 60)} />
            <Button title="Next week" variant="secondary" size="sm" style={{ flex: 1 }} onPress={() => doSnooze(7 * 24 * 60)} />
          </View>
        </View>
      ) : null}
      <Button title="Delete task" variant="danger" fullWidth onPress={remove} />
    </Screen>
  );
}
