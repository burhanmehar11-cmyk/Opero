import { router } from 'expo-router';

import { Button } from '@/components/button';
import { ListRow } from '@/components/list-row';
import { Group } from '@/components/section';
import { PageHeader } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { EmptyState } from '@/components/states';
import { Text } from '@/components/text';
import { clearAssistantHistory, listAssistantHistory, type CreatedRecord } from '@/features/assistant/confirm';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { confirm } from '@/lib/confirm';
import { formatRelativeInstant } from '@/lib/dates';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';

export default function History() {
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const q = useLiveQuery(() => listAssistantHistory(db, ws.id), ['assistant_requests'], [db, ws.id]);
  const [clear] = useAction(async () => {
    if (await confirm({ title: 'Clear capture history?', message: 'Removes your past instructions. Records they created are kept.', confirmLabel: 'Clear', destructive: true })) await clearAssistantHistory(db, ws.id);
  });
  return (
    <Screen>
      <PageHeader title="Capture history" />
      {!settings.storeAssistantHistory ? <Text variant="callout" color="textMuted">History of what you typed or said is off (Settings → Privacy). Confirmed actions are still listed.</Text> : null}
      {!q.data?.length ? (
        <EmptyState icon="time-outline" title="No captures yet" message="Your confirmed and cancelled captures appear here." />
      ) : (
        <>
          <Group>
            {q.data.map((h) => {
              const created = h.result_json ? (JSON.parse(h.result_json) as CreatedRecord[]) : [];
              const first = created[0];
              return (
                <ListRow
                  key={h.id}
                  icon={h.source === 'voice' ? 'mic-outline' : 'create-outline'}
                  title={h.input_text || (h.status === 'confirmed' ? 'Instruction not stored' : 'Cancelled capture')}
                  subtitle={`${h.status === 'confirmed' ? `Saved ${created.length} · ${created.map((c) => c.label).join(', ')}` : h.status === 'cancelled' ? 'Cancelled or undone — nothing saved' : 'Not confirmed'} · ${formatRelativeInstant(h.created_at, ws.timezone, ws.locale)}`}
                  onPress={first ? () => router.push(first.href as never) : undefined}
                />
              );
            })}
          </Group>
          <Button title="Clear history" variant="ghost" fullWidth onPress={clear} />
        </>
      )}
    </Screen>
  );
}
