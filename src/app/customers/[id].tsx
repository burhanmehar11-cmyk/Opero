import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { DocumentRow } from '@/components/document-row';
import { Icon, type IconName } from '@/components/icon';
import { ListRow } from '@/components/list-row';
import { Group, SectionHeader } from '@/components/section';
import { Screen } from '@/components/screen';
import { Banner, EmptyState, LoadingState } from '@/components/states';
import { TaskRow } from '@/components/task-row';
import { Text } from '@/components/text';
import { listActivity } from '@/features/activity/repo';
import { customerDependencies, deleteCustomer, getCustomer, listNotes, setCustomerArchived } from '@/features/customers/repo';
import { deriveState, listDocuments } from '@/features/documents/repo';
import { cancelReminder } from '@/features/notifications/reminders';
import { listTasks } from '@/features/tasks/repo';
import { useAction } from '@/hooks/use-action';
import { useCreateDocument } from '@/hooks/use-create-document';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { confirm } from '@/lib/confirm';
import { formatRelativeInstant } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

export default function CustomerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const { colors } = useTheme();
  const [createDoc] = useCreateDocument();

  const q = useLiveQuery(
    async () => {
      const customer = await getCustomer(db, id);
      if (!customer || customer.workspace_id !== ws.id) return null;
      const now = new Date().toISOString();
      const [tasks, docs, notes, activity] = await Promise.all([
        listTasks(db, ws.id, 'open', { now, customerId: id }),
        listDocuments(db, ws.id, { customerId: id, today }),
        listNotes(db, id),
        listActivity(db, ws.id, { customerId: id, limit: 15 }),
      ]);
      return { customer, tasks, docs, notes, activity };
    },
    ['customers', 'tasks', 'documents', 'payment_records', 'customer_notes', 'activity_events'],
    [db, id, ws.id, today],
  );

  const [archive] = useAction(async () => {
    const c = q.data?.customer;
    if (!c) return;
    const archiving = !c.archived_at;
    if (archiving && !(await confirm({ title: `Archive ${c.name}?`, message: 'They will be hidden from your customer list. Documents, tasks and notes are kept and you can restore them anytime.', confirmLabel: 'Archive' }))) return;
    await setCustomerArchived(db, ws.id, c.id, archiving);
  });

  const [remove] = useAction(async () => {
    const c = q.data?.customer;
    if (!c) return;
    const deps = await customerDependencies(db, c.id);
    if (deps.issuedDocuments > 0) {
      await confirm({ title: "Can't delete this customer", message: `${c.name} has ${deps.issuedDocuments} issued ${deps.issuedDocuments === 1 ? 'document' : 'documents'}. Archive them instead to keep your financial records intact.`, confirmLabel: 'OK' });
      return;
    }
    const parts = [deps.tasks && `${deps.tasks} task${deps.tasks === 1 ? '' : 's'}`, deps.notes && `${deps.notes} note${deps.notes === 1 ? '' : 's'}`, deps.documents && `${deps.documents} draft${deps.documents === 1 ? '' : 's'}`].filter(Boolean);
    const ok = await confirm({
      title: `Delete ${c.name}?`,
      message: `This permanently deletes the customer${parts.length ? ` and their ${parts.join(', ')}` : ''}. This can't be undone.`,
      confirmLabel: 'Delete permanently',
      destructive: true,
    });
    if (!ok) return;
    const { cancelledNotificationIds } = await deleteCustomer(db, ws.id, c.id);
    await Promise.all(cancelledNotificationIds.map(cancelReminder));
    router.back();
  });

  if (q.loading) return <LoadingState />;
  const d = q.data;
  if (!d) {
    return (
      <Screen>
        <EmptyState icon="person-outline" title="Customer not found" message="It may have been deleted." action="Back" onAction={() => router.back()} />
      </Screen>
    );
  }
  const c = d.customer;
  const outstanding = new Map<string, number>();
  for (const doc of d.docs) {
    const s = deriveState(doc, today);
    if (s.isOpen) outstanding.set(doc.currency, (outstanding.get(doc.currency) ?? 0) + s.balance);
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: '', headerRight: () => (
        <Pressable accessibilityRole="button" accessibilityLabel="Edit customer" onPress={() => router.push({ pathname: '/customers/edit', params: { id: c.id } })} hitSlop={10}>
          <Text variant="bodyStrong" color="primary">Edit</Text>
        </Pressable>
      ) }} />
      <View style={{ gap: space.xs }}>
        <Text variant="title" accessibilityRole="header">{c.name}</Text>
        {c.company ? <Text variant="body" color="textMuted">{c.company}</Text> : null}
      </View>
      {c.archived_at ? <Banner tone="info" icon="archive-outline" title="Archived" message="Hidden from your customer list." action="Restore" onAction={archive} /> : null}

      <View style={styles.contactRow}>
        <ContactButton icon="call-outline" label="Call" disabled={!c.phone} onPress={() => c.phone && Linking.openURL(`tel:${c.phone.replace(/[^\d+]/g, '')}`)} />
        <ContactButton icon="chatbubble-outline" label="Text" disabled={!c.phone} onPress={() => c.phone && Linking.openURL(`sms:${c.phone.replace(/[^\d+]/g, '')}`)} />
        <ContactButton icon="mail-outline" label="Email" disabled={!c.email} onPress={() => c.email && Linking.openURL(`mailto:${c.email}`)} />
        <ContactButton icon="create-outline" label="Draft" onPress={() => router.push({ pathname: '/email', params: { customerId: c.id } })} />
      </View>

      {outstanding.size ? (
        <Card style={{ gap: space.xs }}>
          <Text variant="overline" color="textMuted">Owes you</Text>
          {[...outstanding].map(([cur, amt]) => <Text key={cur} variant="amount" tabular>{formatMoney(amt, cur, ws.locale)}</Text>)}
        </Card>
      ) : null}

      <Group title="Contact">
        <ListRow icon="mail-outline" title={c.email ?? 'No email'} subtitle={c.email ? 'Email' : 'Add one with Edit'} />
        <ListRow icon="call-outline" title={c.phone ?? 'No phone'} subtitle={c.phone ? 'Phone' : 'Add one with Edit'} />
        {c.address ? <ListRow icon="location-outline" title={c.address} subtitle="Address" /> : null}
      </Group>

      <View style={styles.actions}>
        <Button title="Quote" icon="document-text-outline" variant="secondary" size="sm" style={styles.flex} onPress={() => createDoc('quote', c.id)} disabled={!!c.archived_at} />
        <Button title="Invoice" icon="receipt-outline" variant="secondary" size="sm" style={styles.flex} onPress={() => createDoc('invoice', c.id)} disabled={!!c.archived_at} />
        <Button title="Task" icon="checkbox-outline" variant="secondary" size="sm" style={styles.flex} onPress={() => router.push({ pathname: '/tasks/edit', params: { customerId: c.id } })} />
      </View>

      <Group title={`Open tasks · ${d.tasks.length}`}>
        {d.tasks.length ? d.tasks.map((t) => <TaskRow key={t.id} task={t} showCustomer={false} />) : <ListRow title="No open tasks" subtitle="Add a follow-up so nothing slips." />}
      </Group>

      <Group title={`Quotes & invoices · ${d.docs.length}`}>
        {d.docs.length ? d.docs.map((doc) => <DocumentRow key={doc.id} doc={doc} today={today} showCustomer={false} />) : <ListRow title="No documents yet" />}
      </Group>

      <Group title={`Notes · ${d.notes.length}`} action="Add note" onAction={() => router.push({ pathname: '/customers/note', params: { customerId: c.id } })}>
        {d.notes.length ? (
          d.notes.map((n) => (
            <ListRow key={n.id} title={n.body} subtitle={formatRelativeInstant(n.created_at, ws.timezone, ws.locale)} onPress={() => router.push({ pathname: '/customers/note', params: { customerId: c.id, noteId: n.id } })} chevron={false} />
          ))
        ) : (
          <ListRow title="No notes yet" subtitle="Keep preferences and context here." />
        )}
      </Group>

      {d.activity.length ? (
        <View style={{ gap: space.sm }}>
          <SectionHeader title="Activity" />
          <Card padded={false}>
            {d.activity.map((a, i) => (
              <View key={a.id} style={[styles.activity, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                <Text variant="callout" style={styles.flex}>{a.summary}</Text>
                <Text variant="caption" color="textSubtle">{formatRelativeInstant(a.created_at, ws.timezone, ws.locale)}</Text>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      <View style={{ gap: space.sm }}>
        <Button title={c.archived_at ? 'Restore customer' : 'Archive customer'} variant="secondary" fullWidth onPress={archive} />
        <Button title="Delete customer" variant="danger" fullWidth onPress={remove} />
      </View>
    </Screen>
  );
}

function ContactButton({ icon, label, onPress, disabled }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.contact, { backgroundColor: colors.surface, borderColor: colors.border, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 }]}
    >
      <Icon name={icon} size={20} color="primary" />
      <Text variant="caption">{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  contactRow: { flexDirection: 'row', gap: space.sm },
  contact: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, minHeight: 64 },
  actions: { flexDirection: 'row', gap: space.sm },
  activity: { flexDirection: 'row', gap: space.md, alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
});
