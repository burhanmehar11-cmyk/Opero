import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, View } from 'react-native';

import { Button } from '@/components/button';
import { DateTimeField } from '@/components/date-time-field';
import { SelectField } from '@/components/option-sheet';
import { HeaderAction, PageHeader } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Banner } from '@/components/states';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { listCustomers } from '@/features/customers/repo';
import { reminderPermission, requestReminderPermission, type PermissionState } from '@/features/notifications/reminders';
import { getTask, type TaskPriority } from '@/features/tasks/repo';
import { createTaskWithReminder, updateTaskWithReminder } from '@/features/tasks/service';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { confirm } from '@/lib/confirm';
import { isAppError } from '@/lib/errors';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

type ReminderChoice = 'none' | 'at' | '15' | '60' | '1440';
const REMINDER_OPTIONS: { value: ReminderChoice; label: string }[] = [
  { value: 'none', label: 'No reminder' },
  { value: 'at', label: 'At due time' },
  { value: '15', label: '15 minutes before' },
  { value: '60', label: '1 hour before' },
  { value: '1440', label: '1 day before' },
];

export default function EditTask() {
  const params = useLocalSearchParams<{ id?: string; customerId?: string; documentId?: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [customerId, setCustomerId] = useState<string | null>(params.customerId ?? null);
  const [dueAt, setDueAt] = useState<string | null>(null);
  const settings = useSettings();
  // New tasks start with the reminder preference from Settings → Reminders.
  const defaultChoice: ReminderChoice = settings.defaultReminderMinutes < 0 ? 'none' : settings.defaultReminderMinutes === 0 ? 'at' : (String(settings.defaultReminderMinutes) as ReminderChoice);
  const [reminder, setReminder] = useState<ReminderChoice>(params.id ? 'none' : defaultChoice);
  const [priority, setPriority] = useState<TaskPriority>('normal');
  const [documentId, setDocumentId] = useState<string | null>(params.documentId ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [permission, setPermission] = useState<PermissionState>('undetermined');

  const customers = useLiveQuery(() => listCustomers(db, ws.id), ['customers'], [db, ws.id]);
  const customerOptions = useMemo(() => [{ value: '', label: 'No customer' }, ...(customers.data ?? []).map((c) => ({ value: c.id, label: c.name, description: c.company }))], [customers.data]);

  useEffect(() => {
    reminderPermission().then(setPermission);
    if (!params.id) return;
    getTask(db, params.id).then((t) => {
      if (!t) return;
      setTitle(t.title);
      setNotes(t.notes ?? '');
      setCustomerId(t.customer_id);
      setDocumentId(t.document_id);
      setDueAt(t.due_at);
      setPriority(t.priority);
      if (!t.reminder_at) setReminder('none');
      else if (!t.due_at || t.reminder_at === t.due_at) setReminder('at');
      else {
        const diff = Math.round((Date.parse(t.due_at) - Date.parse(t.reminder_at)) / 60000);
        setReminder((['15', '60', '1440'].includes(String(diff)) ? String(diff) : 'at') as ReminderChoice);
      }
    });
  }, [db, params.id]);

  const reminderAt = (): string | null => {
    if (!dueAt || reminder === 'none') return null;
    if (reminder === 'at') return dueAt;
    return new Date(Date.parse(dueAt) - Number(reminder) * 60_000).toISOString();
  };

  const [save, saving] = useAction(async () => {
    setErrors({});
    const rAt = reminderAt();
    if (rAt && permission !== 'granted') {
      if (permission === 'undetermined') {
        const go = await confirm({
          title: 'Allow reminders?',
          message: 'Opero schedules reminders on this device only. Your phone will ask for permission next. Delivery depends on your device settings.',
          confirmLabel: 'Continue',
        });
        if (go) setPermission(await requestReminderPermission());
      }
    }
    const input = { title, notes, customer_id: customerId || null, document_id: documentId, due_at: dueAt, reminder_at: rAt, priority };
    try {
      if (params.id) await updateTaskWithReminder(db, ws.id, params.id, input);
      else await createTaskWithReminder(db, ws.id, input);
      router.back();
    } catch (e) {
      if (isAppError(e) && e.code === 'validation') {
        setErrors({ [typeof e.details?.field === 'string' ? e.details.field : 'title']: e.message });
        return;
      }
      throw e;
    }
  });

  return (
    <Screen footer={<Button title={params.id ? 'Save task' : 'Add task'} size="lg" fullWidth loading={saving} onPress={save} />}>
      <Stack.Screen options={{ headerLeft: () => <HeaderAction label="Cancel" onPress={() => router.back()} /> }} />
      <PageHeader title={params.id ? 'Edit task' : 'New task'} />
      <TextField label="Task" value={title} onChangeText={setTitle} placeholder="e.g. Call Sarah about the proposal" autoFocus={!params.id} error={errors.title} />
      <SelectField label="Customer" value={customerId ?? ''} options={customerOptions} onChange={(v) => setCustomerId(v || null)} searchable />
      <DateTimeField label="Due" optional value={dueAt} onChange={(v) => { if (v && !dueAt && !params.id) setReminder(defaultChoice); setDueAt(v); if (!v) setReminder('none'); }} timezone={ws.timezone} locale={ws.locale} hint={dueAt ? `Shown in ${ws.timezone.replace(/_/g, ' ')}` : undefined} />
      {dueAt ? (
        <SelectField label="Reminder" value={reminder} options={REMINDER_OPTIONS} onChange={setReminder} hint="Local notification on this device. Your phone's settings can delay or silence it." />
      ) : null}
      {reminder !== 'none' && permission === 'denied' ? (
        <Banner tone="warning" icon="notifications-off-outline" title="Notifications are off for Opero" message="The task is saved, but no alert will appear. You'll still see it in Today." action="Settings" onAction={() => Linking.openSettings()} />
      ) : null}
      <View style={{ gap: space.xs + 2 }}>
        <Text variant="subheading">Priority</Text>
        <Segmented value={priority} onChange={setPriority} options={[{ value: 'low', label: 'Low' }, { value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' }]} />
      </View>
      <TextField label="Notes" optional value={notes} onChangeText={setNotes} multiline />
    </Screen>
  );
}
