import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { HeaderAction, HeroCard, IconTile, LedgerRow, SectionTitle, type Tone } from '@/components/ledger';
import { FadeIn } from '@/components/motion';
import { Screen } from '@/components/screen';
import { Banner } from '@/components/states';
import { TaskRow } from '@/components/task-row';
import { Text } from '@/components/text';
import { listActivity } from '@/features/activity/repo';
import { eraseAllData } from '@/features/backup/backup';
import { limitsEnforced, PLANS } from '@/features/billing/plans';
import { listChase } from '@/features/chase/repo';
import { runDueRecurring } from '@/features/recurring/repo';
import { listDocuments, receivablesByCurrency } from '@/features/documents/repo';
import { cancelAllReminders } from '@/features/notifications/reminders';
import { setSetting } from '@/features/settings/repo';
import { listTasks } from '@/features/tasks/repo';
import { useAction } from '@/hooks/use-action';
import { useCreateDocument } from '@/hooks/use-create-document';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useToday } from '@/hooks/use-today';
import { confirm } from '@/lib/confirm';
import { addDaysLocal, formatInstant, formatLocalDate, formatRelativeInstant, parseLocalDate, zonedInstant } from '@/lib/dates';
import { formatAmount, formatCode } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

export default function Today() {
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const today = useToday();
  // Beta users were promised a notice in the app before paid plans start (shown once, Free only).
  const plansNotice = limitsEnforced() && settings.plan === 'free' && !settings.tipsSeen.includes('plans-start');
  const [createDoc] = useCreateDocument();

  // Recurring invoices become drafts on their dates (checked when Today opens).
  useEffect(() => {
    runDueRecurring(db, ws, today).catch(() => undefined);
  }, [db, ws, today]);

  const q = useLiveQuery(
    async () => {
      const now = new Date().toISOString();
      const at = (d: string) => {
        const p = parseLocalDate(d);
        return zonedInstant(ws.timezone, p.year, p.month, p.day).toISOString();
      };
      const [open, receivables, drafts, activity, chase] = await Promise.all([
        listTasks(db, ws.id, 'open', { now }),
        receivablesByCurrency(db, ws.id, today),
        listDocuments(db, ws.id, { filter: 'draft', today, limit: 3 }),
        listActivity(db, ws.id, { limit: 6 }),
        listChase(db, ws.id, today),
      ]);
      const weekEnd = at(addDaysLocal(today, 8));
      const dated = open.filter((t) => t.due_at);
      const next = dated[0] ?? open[0] ?? null;
      const rest = open.filter((t) => t.id !== next?.id);
      const overdue = rest.filter((t) => t.due_at && t.due_at < now);
      const upcoming = rest.filter((t) => t.due_at && t.due_at >= now && t.due_at < weekEnd).slice(0, 5);
      const toChase = chase.filter((c) => !c.remindedRecently);
      return { next, overdue, upcoming, receivables, drafts, activity, openCount: open.length, toChase };
    },
    ['tasks', 'documents', 'payment_records', 'activity_events', 'customers'],
    [db, ws.id, ws.timezone, today],
  );

  const [startFresh] = useAction(async () => {
    const ok = await confirm({ title: 'Clear sample data?', message: 'This deletes the sample workspace so you can set up your own business.', confirmLabel: 'Clear and set up', destructive: true });
    if (!ok) return;
    await cancelAllReminders();
    await eraseAllData(db);
    router.replace('/onboarding');
  });

  const d = q.data;
  const empty = d && !d.next && !d.receivables.length && !d.drafts.length && !d.activity.length;
  const nextWhen = d?.next?.due_at ? formatRelativeInstant(d.next.due_at, ws.timezone, ws.locale) : null;
  const nextOverdue = !!d?.next?.due_at && d.next.due_at < new Date().toISOString();

  return (
    <Screen topInset onRefresh={q.refresh}>
      <View style={styles.topRow}>
        <Text variant="callout" color="textMuted" numberOfLines={1} style={{ flex: 1 }}>{ws.name}</Text>
        <ThemeToggle />
        <HeaderAction label="Search" onPress={() => router.push('/search')} />
      </View>
      <View style={{ gap: 2, marginTop: -space.sm }}>
        <Text variant="overline" color="textMuted">{formatLocalDate(today, ws.locale, { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
        <Text variant="hero" accessibilityRole="header">Today</Text>
      </View>

      {plansNotice ? (
        <Banner
          tone="info"
          icon="star-outline"
          title="Free and Pro plans have started"
          message={`Free includes ${PLANS.free.limits.activeCustomers} active customers and ${PLANS.free.limits.issuedDocumentsPerMonth} issued documents a month. Everything you already made stays yours and stays open. See More → Plans for Pro.`}
          action="Got it"
          onAction={() => setSetting(db, 'tipsSeen', [...settings.tipsSeen, 'plans-start'])}
        />
      ) : null}
      {ws.is_demo ? <Banner tone="warning" icon="flask-outline" title="Sample data" message="Records marked “Sample” are examples." action="Start fresh" onAction={startFresh} /> : null}

      {d?.next ? (
        <FadeIn delay={80}>
        <HeroCard
          overline={nextOverdue ? 'Overdue follow-up' : 'Next follow-up'}
          title={d.next.title}
          meta={[nextWhen, d.next.customer_name?.replace(/^Sample · /, '')].filter(Boolean).join(' · ') || 'No due date'}
          onPress={() => router.push(`/tasks/${d.next!.id}`)}
        />
        </FadeIn>
      ) : null}

      <QuickCreate
        items={[
          { icon: 'document-text-outline', label: 'Quote', tone: 'info', onPress: () => createDoc('quote') },
          { icon: 'receipt-outline', label: 'Invoice', tone: 'primary', onPress: () => createDoc('invoice') },
          { icon: 'wallet-outline', label: 'Expense', tone: 'warning', onPress: () => router.push('/expenses/edit') },
          { icon: 'checkbox-outline', label: 'Task', tone: 'success', onPress: () => router.push('/tasks/edit') },
          { icon: 'person-add-outline', label: 'Customer', tone: 'neutral', onPress: () => router.push('/customers/edit') },
        ]}
      />

      {empty ? (
        <View style={{ gap: space.md }}>
          <SectionTitle title="Get started" />
          <Text variant="body" color="textMuted">Tap Capture and try “Quote Sarah Malik USD 750 for brand identity design and remind me Friday at 10 AM to follow up” — or start by hand.</Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button title="Create a quote" style={{ flex: 1 }} onPress={() => createDoc('quote')} />
            <Button title="Add a customer" variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/customers/edit')} />
          </View>
        </View>
      ) : null}

      {d?.toChase.length ? (
        <View>
          <SectionTitle title="Get paid" action="See all" onAction={() => router.push('/chase')} />
          {d.toChase.slice(0, 3).map((c) => (
            <LedgerRow
              key={c.doc.id}
              icon={c.doc.type === 'quote' ? 'document-text-outline' : 'cash-outline'}
              tone={c.reason === 'overdue' ? 'danger' : c.doc.type === 'quote' ? 'info' : 'warning'}
              title={`Remind ${c.customer.name?.replace(/^Sample · /, '') ?? 'customer'}`}
              meta={`${c.doc.type === 'quote' ? 'Quote' : 'Invoice'} ${c.doc.number ?? ''} · ${c.reason === 'overdue' ? `${c.days} ${c.days === 1 ? 'day' : 'days'} overdue` : c.reason === 'deposit_due' ? 'deposit unpaid' : c.reason === 'quote_waiting' ? 'no answer yet' : 'due soon'}`}
              value={formatAmount(c.amount, c.doc.currency, ws.locale)}
              valueMeta={c.doc.currency}
              valueColor={c.reason === 'overdue' ? 'danger' : 'text'}
              onPress={() => router.push({ pathname: '/remind', params: { documentId: c.doc.id } })}
            />
          ))}
        </View>
      ) : null}

      {d?.receivables.length ? (
        <View>
          <SectionTitle title="Outstanding invoices" />
          {d.receivables.map((r) => (
            <LedgerRow
              key={r.currency}
              title={formatCode(r.outstanding, r.currency, ws.locale)}
              meta={`${r.count} open ${r.count === 1 ? 'invoice' : 'invoices'}${r.overdueCount ? ` · ${formatAmount(r.overdue, r.currency, ws.locale)} overdue` : ''}`}
              value="View"
              valueColor="primary"
              onPress={() => router.push({ pathname: '/(tabs)/documents', params: { tab: 'invoice', filter: 'open', currency: r.currency } })}
              accessibilityLabel={`Outstanding ${formatCode(r.outstanding, r.currency, ws.locale)} across ${r.count} invoices. View invoices`}
            />
          ))}
        </View>
      ) : null}

      {d?.overdue.length ? (
        <View>
          <SectionTitle title={`Overdue · ${d.overdue.length}`} action="All tasks" onAction={() => router.push('/tasks')} />
          {d.overdue.slice(0, 5).map((t) => <TaskRow key={t.id} task={t} />)}
        </View>
      ) : null}

      {d?.upcoming.length ? (
        <View>
          <SectionTitle title="Upcoming" action={d.overdue.length ? undefined : 'All tasks'} onAction={() => router.push('/tasks')} />
          {d.upcoming.map((t) => <TaskRow key={t.id} task={t} />)}
        </View>
      ) : null}

      {d?.drafts.length ? (
        <View>
          <SectionTitle title="Drafts to finish" />
          {d.drafts.map((doc) => (
            <LedgerRow
              key={doc.id}
              title={`${doc.type === 'quote' ? 'Quote' : 'Invoice'} draft${doc.customer_name ? ` · ${doc.customer_name.replace(/^Sample · /, '')}` : ''}`}
              meta={doc.title ?? 'No description yet'}
              value={doc.total_minor ? formatAmount(doc.total_minor, doc.currency, ws.locale) : null}
              onPress={() => router.push(`/documents/${doc.id}`)}
            />
          ))}
        </View>
      ) : null}

      {d?.activity.length ? (
        <View>
          <SectionTitle title="Recent activity" />
          {d.activity.map((a) => (
            <LedgerRow
              key={a.id}
              title={a.summary}
              meta={formatInstant(a.created_at, ws.timezone, ws.locale, { hour: 'numeric', minute: '2-digit' })}
              value={relativeDay(a.created_at, ws.timezone, ws.locale)}
              valueColor="textMuted"
              valueMeta={a.amount_minor !== null && a.currency ? formatAmount(Math.abs(a.amount_minor), a.currency, ws.locale) : null}
            />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

function relativeDay(iso: string, tz: string, locale: string) {
  return formatRelativeInstant(iso, tz, locale).split(',')[0] ?? '';
}

/** One-tap light/dark switch. "Match system" stays available in More → Appearance. */
function ThemeToggle() {
  const db = useDb();
  const { dark } = useTheme();
  const next = dark ? 'light' : 'dark';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Switch to ${next} theme`}
      onPress={() => setSetting(db, 'theme', next)}
      hitSlop={8}
      style={({ pressed }) => [styles.themeBtn, pressed && { opacity: 0.6 }]}
    >
      <Icon name={dark ? 'sunny-outline' : 'moon-outline'} size={20} color="text" />
    </Pressable>
  );
}

function QuickCreate({ items }: { items: { icon: IconName; label: string; tone: Tone; onPress: () => void }[] }) {
  const { colors } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} accessibilityLabel="Create manually">
      {items.map((i) => (
        <Pressable
          key={i.label}
          accessibilityRole="button"
          accessibilityLabel={`New ${i.label.toLowerCase()}`}
          onPress={i.onPress}
          style={({ pressed }) => [styles.chip, { borderColor: colors.borderStrong, backgroundColor: colors.surface }, pressed && { opacity: 0.7 }]}
        >
          <IconTile name={i.icon} tone={i.tone} size={30} />
          <Text variant="subheading">{i.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  chip: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.xs + 2, paddingRight: space.lg, minHeight: 44, borderRadius: radius.pill, borderWidth: 1 },
  themeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
