import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { DocumentRow } from '@/components/document-row';
import { Icon, type IconName } from '@/components/icon';
import { Group, SectionHeader } from '@/components/section';
import { Screen } from '@/components/screen';
import { Banner, EmptyState } from '@/components/states';
import { TaskRow } from '@/components/task-row';
import { Text } from '@/components/text';
import { listActivity } from '@/features/activity/repo';
import { eraseAllData } from '@/features/backup/backup';
import { listDocuments, receivablesByCurrency } from '@/features/documents/repo';
import { cancelAllReminders } from '@/features/notifications/reminders';
import { listTasks } from '@/features/tasks/repo';
import { useAction } from '@/hooks/use-action';
import { useCreateDocument } from '@/hooks/use-create-document';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { confirm } from '@/lib/confirm';
import { addDaysLocal, formatRelativeInstant, greetingFor, parseLocalDate, zonedInstant } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

export default function Today() {
  const db = useDb();
  const ws = useWorkspace();
  const today = useToday();
  const { colors } = useTheme();
  const [createDoc] = useCreateDocument();

  const data = useLiveQuery(
    async () => {
      const now = new Date().toISOString();
      const { year, month, day } = parseLocalDate(addDaysLocal(today, 1));
      const dayEnd = zonedInstant(ws.timezone, year, month, day).toISOString();
      const weekEnd = (() => {
        const p = parseLocalDate(addDaysLocal(today, 8));
        return zonedInstant(ws.timezone, p.year, p.month, p.day).toISOString();
      })();
      const [overdue, upcoming, receivables, overdueInvoices, drafts, activity] = await Promise.all([
        listTasks(db, ws.id, 'overdue', { now }),
        listTasks(db, ws.id, 'upcoming', { now, limit: 30 }),
        receivablesByCurrency(db, ws.id, today),
        listDocuments(db, ws.id, { type: 'invoice', filter: 'overdue', today, limit: 3 }),
        listDocuments(db, ws.id, { filter: 'draft', today, limit: 3 }),
        listActivity(db, ws.id, { limit: 6 }),
      ]);
      const dueToday = upcoming.filter((t) => t.due_at && t.due_at < dayEnd);
      const thisWeek = upcoming.filter((t) => t.due_at && t.due_at >= dayEnd && t.due_at < weekEnd).slice(0, 4);
      return { overdue, dueToday, thisWeek, receivables, overdueInvoices, drafts, activity };
    },
    ['tasks', 'documents', 'payment_records', 'activity_events', 'customers'],
    [db, ws.id, ws.timezone, today],
  );

  const [startFresh] = useAction(async () => {
    const ok = await confirm({
      title: 'Clear sample data?',
      message: 'This deletes the sample workspace so you can set up your own business.',
      confirmLabel: 'Clear and set up',
      destructive: true,
    });
    if (!ok) return;
    await cancelAllReminders();
    await eraseAllData(db);
    router.replace('/onboarding');
  });

  const d = data.data;
  const firstName = ws.owner_name?.split(/\s+/)[0];
  const nothingYet = d && !d.overdue.length && !d.dueToday.length && !d.thisWeek.length && !d.receivables.length && !d.drafts.length && !d.activity.length;

  return (
    <Screen topInset onRefresh={data.refresh}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text variant="callout" color="textMuted">{greetingFor(ws.timezone)}{firstName ? `, ${firstName}` : ''}</Text>
          <Text variant="title" accessibilityRole="header" numberOfLines={1}>{ws.name}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Search" onPress={() => router.push('/search')} style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} hitSlop={6}>
          <Icon name="search" size={20} />
        </Pressable>
      </View>

      {ws.is_demo ? (
        <Banner tone="warning" icon="flask-outline" title="You're exploring sample data" message="Records marked “Sample” are examples." action="Start fresh" onAction={startFresh} />
      ) : null}

      {/* Receivables — real totals, grouped by currency (never summed across currencies). */}
      <Card style={[styles.money, { backgroundColor: colors.primary, borderColor: colors.primary }]} onPress={() => router.push({ pathname: '/(tabs)/documents', params: { tab: 'invoice', filter: 'open' } })} accessibilityLabel="Outstanding invoices">
        <Text variant="overline" color="onPrimary" style={{ opacity: 0.8 }}>Outstanding</Text>
        {d?.receivables.length ? (
          d.receivables.map((r) => (
            <View key={r.currency} style={{ gap: 2 }}>
              <Text variant="amount" color="onPrimary" tabular>{formatMoney(r.outstanding, r.currency, ws.locale)}</Text>
              <Text variant="callout" color="onPrimary" style={{ opacity: 0.85 }}>
                {r.count} open {r.count === 1 ? 'invoice' : 'invoices'}
                {r.overdueCount ? ` · ${formatMoney(r.overdue, r.currency, ws.locale)} overdue` : ''}
              </Text>
            </View>
          ))
        ) : (
          <Text variant="heading" color="onPrimary">{d ? 'Nothing outstanding' : ' '}</Text>
        )}
      </Card>

      <View style={styles.quick}>
        <QuickAction icon="document-text-outline" label="Quote" onPress={() => createDoc('quote')} />
        <QuickAction icon="receipt-outline" label="Invoice" onPress={() => createDoc('invoice')} />
        <QuickAction icon="checkbox-outline" label="Task" onPress={() => router.push('/tasks/edit')} />
        <QuickAction icon="person-add-outline" label="Customer" onPress={() => router.push('/customers/edit')} />
      </View>

      {nothingYet ? (
        <Card>
          <EmptyState icon="sparkles-outline" title="Your day starts here" message="Tap Capture and try “Quote Sarah $750 for branding and remind me Friday at 10”, or use the quick actions above." />
        </Card>
      ) : null}

      {d && (d.overdue.length > 0 || d.dueToday.length > 0) ? (
        <Group title={d.overdue.length ? `Needs attention · ${d.overdue.length + d.dueToday.length}` : `Today · ${d.dueToday.length}`} action="All tasks" onAction={() => router.push('/tasks')}>
          {[...d.overdue, ...d.dueToday].slice(0, 6).map((t) => <TaskRow key={t.id} task={t} />)}
        </Group>
      ) : null}

      {d?.thisWeek.length ? (
        <Group title="Coming up" action={d.overdue.length || d.dueToday.length ? undefined : 'All tasks'} onAction={() => router.push('/tasks')}>
          {d.thisWeek.map((t) => <TaskRow key={t.id} task={t} />)}
        </Group>
      ) : null}

      {d?.overdueInvoices.length ? (
        <Group title="Overdue invoices" action="Follow up" onAction={() => router.push({ pathname: '/(tabs)/documents', params: { tab: 'invoice', filter: 'overdue' } })}>
          {d.overdueInvoices.map((doc) => <DocumentRow key={doc.id} doc={doc} today={today} />)}
        </Group>
      ) : null}

      {d?.drafts.length ? (
        <Group title="Drafts to finish">
          {d.drafts.map((doc) => <DocumentRow key={doc.id} doc={doc} today={today} />)}
        </Group>
      ) : null}

      {d?.activity.length ? (
        <View style={{ gap: space.sm }}>
          <SectionHeader title="Recent activity" />
          <Card padded={false}>
            {d.activity.map((a, i) => (
              <View key={a.id} style={[styles.activity, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                <Text variant="callout" style={{ flex: 1 }} numberOfLines={2}>{a.summary}</Text>
                <Text variant="caption" color="textSubtle">{formatRelativeInstant(a.created_at, ws.timezone, ws.locale).replace(/,.*$/, '')}</Text>
              </View>
            ))}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

function QuickAction({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`New ${label.toLowerCase()}`}
      onPress={onPress}
      style={({ pressed }) => [styles.quickItem, { backgroundColor: colors.surface, borderColor: colors.border }, pressed && { opacity: 0.8 }]}
    >
      <Icon name={icon} size={22} color="primary" />
      <Text variant="caption" color="text" maxFontSizeMultiplier={1.4}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  money: { gap: space.sm, paddingVertical: space.xl },
  quick: { flexDirection: 'row', gap: space.sm },
  quickItem: { flex: 1, alignItems: 'center', gap: space.xs, paddingVertical: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, minHeight: 72, justifyContent: 'center' },
  activity: { flexDirection: 'row', gap: space.md, alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
});
