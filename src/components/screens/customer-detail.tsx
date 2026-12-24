import { router } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { DocumentRow } from '@/components/document-row';
import { Icon, type IconName } from '@/components/icon';
import { Avatar, HeroCard, LedgerRow, SectionTitle } from '@/components/ledger';
import { ScreenAction, useBack } from '@/components/pane';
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
import { formatLocalDate, formatRelativeInstant, instantToLocalDate } from '@/lib/dates';
import { formatAmount, formatCode } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

/** A customer's page: full screen on phones, the right-hand pane on wide screens. */
export function CustomerDetail({ id }: { id: string }) {
  const back = useBack();
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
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
        listActivity(db, ws.id, { customerId: id, limit: 25 }),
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
    if (archiving && !(await confirm({ title: `Archive ${c.name}?`, message: 'Hidden from your customer list. Documents, payments, tasks and notes are kept, and you can restore anytime.', confirmLabel: 'Archive' }))) return;
    await setCustomerArchived(db, ws.id, c.id, archiving);
  });

  const [remove] = useAction(async () => {
    const c = q.data?.customer;
    if (!c) return;
    const deps = await customerDependencies(db, c.id);
    if (deps.issuedDocuments > 0) {
      const ok = await confirm({
        title: "This customer can't be deleted",
        message: `${c.name} has ${deps.issuedDocuments} issued ${deps.issuedDocuments === 1 ? 'document' : 'documents'}, which must stay in your records. Archive instead to hide them.`,
        confirmLabel: c.archived_at ? 'OK' : 'Archive instead',
      });
      if (ok && !c.archived_at) await setCustomerArchived(db, ws.id, c.id, true);
      return;
    }
    const parts = [deps.tasks && `${deps.tasks} task${deps.tasks === 1 ? '' : 's'}`, deps.notes && `${deps.notes} note${deps.notes === 1 ? '' : 's'}`, deps.documents && `${deps.documents} draft${deps.documents === 1 ? '' : 's'}`].filter(Boolean);
    const ok = await confirm({ title: `Delete ${c.name}?`, message: `This permanently deletes the customer${parts.length ? ` and their ${parts.join(', ')}` : ''}. This can't be undone.`, confirmLabel: 'Delete permanently', destructive: true });
    if (!ok) return;
    const { cancelledNotificationIds } = await deleteCustomer(db, ws.id, c.id);
    await Promise.all(cancelledNotificationIds.map(cancelReminder));
    back();
  });

  if (q.loading) return <LoadingState />;
  const d = q.data;
  if (!d) return <Screen><EmptyState icon="person-outline" title="Customer not found" message="It may have been deleted." action="Back" onAction={back} /></Screen>;
  const c = d.customer;

  // Balance per currency from open invoices — never summed across currencies.
  const balances = new Map<string, { amount: number; docs: typeof d.docs }>();
  for (const doc of d.docs) {
    const s = deriveState(doc, today);
    if (!s.isOpen) continue;
    const b = balances.get(doc.currency) ?? { amount: 0, docs: [] };
    b.amount += s.balance;
    b.docs.push(doc);
    balances.set(doc.currency, b);
  }
  const next = d.tasks.find((t) => t.due_at) ?? d.tasks[0];
  const displayName = c.name.replace(/^Sample · /, '');

  return (
    <Screen>
      <ScreenAction label="Edit" onPress={() => router.push({ pathname: '/customers/edit', params: { id: c.id } })} />
      <View style={styles.identity}>
        <Avatar name={c.name} />
        <View style={{ flex: 1 }}>
          <Text variant="title" accessibilityRole="header">{c.name}</Text>
          {c.company ? <Text variant="body" color="textMuted">{c.company}</Text> : null}
        </View>
      </View>
      {c.archived_at ? <Banner tone="info" icon="archive-outline" title="Archived" message="Hidden from your active customers." action="Restore" onAction={archive} /> : null}

      {[...balances].map(([cur, b]) => {
        const first = b.docs[0]!;
        return (
          <HeroCard
            key={cur}
            overline={`Outstanding · ${b.docs.length} ${b.docs.length === 1 ? 'invoice' : 'invoices'}`}
            title={formatCode(b.amount, cur, ws.locale)}
            meta={b.docs.length === 1 ? `Invoice ${first.number}${first.due_date ? ` · Due ${formatLocalDate(first.due_date, ws.locale, { day: 'numeric', month: 'short' })}` : ''}` : 'Tap to see the invoices'}
            onPress={() => (b.docs.length === 1 ? router.push(`/documents/${first.id}`) : router.push({ pathname: '/(tabs)/documents', params: { tab: 'invoice', filter: 'open', currency: cur } }))}
          />
        );
      })}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        <Chip icon="document-text-outline" label="Quote" disabled={!!c.archived_at} onPress={() => createDoc('quote', c.id)} />
        <Chip icon="receipt-outline" label="Invoice" disabled={!!c.archived_at} onPress={() => createDoc('invoice', c.id)} />
        <Chip icon="alarm-outline" label="Task" onPress={() => router.push({ pathname: '/tasks/edit', params: { customerId: c.id } })} />
        <Chip icon="create-outline" label="Note" onPress={() => router.push({ pathname: '/customers/note', params: { customerId: c.id } })} />
        <Chip icon="mail-outline" label="Email draft" onPress={() => router.push({ pathname: '/email', params: { customerId: c.id } })} />
      </ScrollView>

      <View>
        <SectionTitle title="Next commitment" action={d.tasks.length > 1 ? `All ${d.tasks.length}` : undefined} onAction={() => router.push('/tasks')} />
        {next ? (
          <LedgerRow
            title={next.title}
            meta={next.due_at ? formatRelativeInstant(next.due_at, ws.timezone, ws.locale) : 'No due date'}
            valueColor="danger"
            value={next.due_at && next.due_at < new Date().toISOString() ? 'Overdue' : null}
            onPress={() => router.push(`/tasks/${next.id}`)}
          />
        ) : (
          <LedgerRow title="Nothing scheduled" meta={`Add a follow-up so ${displayName} doesn't slip.`} onPress={() => router.push({ pathname: '/tasks/edit', params: { customerId: c.id } })} />
        )}
        {d.tasks.filter((t) => t.id !== next?.id).slice(0, 3).map((t) => <TaskRow key={t.id} task={t} showCustomer={false} />)}
      </View>

      <View>
        <SectionTitle title="Quotes & invoices" />
        {d.docs.length ? d.docs.map((doc) => <DocumentRow key={doc.id} doc={doc} today={today} showCustomer={false} />) : <LedgerRow title="No documents yet" meta="Create a quote or invoice from the buttons above." />}
      </View>

      <View>
        <SectionTitle title="Contact" action="Edit" onAction={() => router.push({ pathname: '/customers/edit', params: { id: c.id } })} />
        <LedgerRow icon="mail-outline" title={c.email ?? 'No email'} meta={c.email ? 'Email' : null} value={c.email ? 'Email' : null} valueColor="primary" onPress={c.email ? () => Linking.openURL(`mailto:${c.email}`) : undefined} chevron={false} />
        <LedgerRow icon="call-outline" title={c.phone ?? 'No phone'} meta={c.phone ? 'Phone' : null} value={c.phone ? 'Call' : null} valueColor="primary" onPress={c.phone ? () => Linking.openURL(`tel:${c.phone!.replace(/[^\d+]/g, '')}`) : undefined} chevron={false} />
        {c.address ? <LedgerRow icon="location-outline" title={c.address} meta="Address" /> : null}
      </View>

      <View>
        <SectionTitle title={`Notes${d.notes.length ? ` · ${d.notes.length}` : ''}`} action="Add" onAction={() => router.push({ pathname: '/customers/note', params: { customerId: c.id } })} />
        {d.notes.length ? d.notes.map((n) => (
          <LedgerRow key={n.id} title={n.body} meta={formatRelativeInstant(n.created_at, ws.timezone, ws.locale)} onPress={() => router.push({ pathname: '/customers/note', params: { customerId: c.id, noteId: n.id } })} chevron={false} />
        )) : <LedgerRow title="No notes yet" meta="Preferences, context, what you agreed." />}
      </View>

      {d.activity.length ? (
        <View>
          <SectionTitle title="History" />
          {d.activity.map((a) => (
            <LedgerRow
              key={a.id}
              title={a.summary}
              meta={formatLocalDate(instantToLocalDate(a.created_at, ws.timezone), ws.locale)}
              value={a.amount_minor !== null && a.currency ? `${a.amount_minor < 0 ? '−' : ''}${formatAmount(Math.abs(a.amount_minor), a.currency, ws.locale)}` : null}
              onPress={a.entity_type === 'document' || a.entity_type === 'payment' ? () => router.push(`/documents/${a.entity_id}`) : a.entity_type === 'task' ? () => router.push(`/tasks/${a.entity_id}`) : undefined}
            />
          ))}
        </View>
      ) : null}

      <View style={{ gap: space.xs }}>
        <Button title={c.archived_at ? 'Restore customer' : 'Archive customer'} variant="secondary" fullWidth onPress={archive} />
        <Button title="Delete customer" variant="link" fullWidth onPress={remove} />
      </View>
    </Screen>
  );
}

function Chip({ icon, label, onPress, disabled }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`New ${label.toLowerCase()}`}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, { borderColor: colors.borderStrong, backgroundColor: colors.surface, opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }]}
    >
      <Icon name={icon} size={18} color="primary" />
      <Text variant="subheading">{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  chip: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, minHeight: 44, borderRadius: radius.pill, borderWidth: 1 },
});
