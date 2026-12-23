import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';

import { HeroCard, LedgerRow, ListGroup, PageHeader } from '@/components/ledger';
import { getTemplate } from '@/features/documents/templates';
import { canRate, inviteFriend, openStoreListing, sendFeedback } from '@/features/feedback/rate';
import { Wordmark } from '@/components/logo';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Text } from '@/components/text';
import { getUsage, PLANS } from '@/features/billing/plans';
import { purchasesSupported } from '@/features/billing/store';
import { reminderPermission, type PermissionState } from '@/features/notifications/reminders';
import { setSetting, type ThemePreference } from '@/features/settings/repo';
import { useLiveQuery } from '@/hooks/use-live-query';
import { formatInstant } from '@/lib/dates';
import { currencyLabel, timeZoneLabel } from '@/lib/locale';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { space } from '@/theme/tokens';

export default function More() {
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const { colors } = useTheme();
  const [perm, setPerm] = useState<PermissionState>('undetermined');
  const usage = useLiveQuery(() => getUsage(db, ws.id, ws.timezone), ['customers', 'documents'], [db, ws.id, ws.timezone]);

  useEffect(() => {
    reminderPermission().then(setPerm);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && reminderPermission().then(setPerm));
    return () => sub.remove();
  }, []);

  const plan = PLANS[settings.plan];
  const u = usage.data;

  return (
    <Screen topInset>
      <PageHeader title="More" />

      {settings.plan !== 'pro' ? (
        <HeroCard overline="Opero Pro" title="Get paid faster" meta="Payment links and QR, deposits, reminders, reports and unlimited documents" onPress={() => router.push('/plans')} accessibilityLabel="Opero Pro. See what Pro includes">
          <View style={{ flexDirection: 'row', marginTop: space.sm }}>
            <View style={{ backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: space.md, paddingVertical: space.xs }}>
              <Text variant="caption" color="onAccent">See plans</Text>
            </View>
          </View>
        </HeroCard>
      ) : null}

      <ListGroup title="Get paid">
        <LedgerRow icon="cash-outline" tone="success" title="Get paid" meta="Who owes you, deposits due, quotes waiting" onPress={() => router.push('/chase')} />
        <LedgerRow icon="repeat-outline" tone="primary" title="Recurring invoices" meta="Drafts prepared on schedule" onPress={() => router.push('/recurring')} />
        <LedgerRow icon="mail-outline" tone="info" title="Email drafts" meta="Follow-ups, payment reminders, thank-yous" onPress={() => router.push('/email')} divider={false} />
      </ListGroup>

      <ListGroup title="Money & insights">
        <LedgerRow icon="wallet-outline" tone="warning" title="Expenses" meta="Costs and receipts" onPress={() => router.push('/expenses')} />
        <LedgerRow icon="stats-chart-outline" tone="info" title="Report" meta="Paid, unpaid, overdue, trends, top clients and items" onPress={() => router.push('/reports')} />
        <LedgerRow icon="calculator-outline" tone="success" title="Business tools" meta="Profit margin, hourly rate, break-even, tax" onPress={() => router.push('/tools')} divider={false} />
      </ListGroup>

      <ListGroup title="Work">
        <LedgerRow icon="checkbox-outline" tone="success" title="Tasks & follow-ups" onPress={() => router.push('/tasks')} />
        <LedgerRow icon="search-outline" tone="neutral" title="Search records" onPress={() => router.push('/search')} />
        <LedgerRow icon="time-outline" tone="neutral" title="Capture history" onPress={() => router.push('/history')} divider={false} />
      </ListGroup>

      <ListGroup title="Your business">
        <LedgerRow icon="briefcase-outline" tone="primary" title="Business profile" meta={ws.logo_uri ? `${ws.name} · logo added` : `${ws.name} · add your logo`} onPress={() => router.push('/settings/business')} />
        <LedgerRow icon="color-palette-outline" tone="primary" title="Templates" meta={`${getTemplate(settings.documentTemplate).name} · 24 templates in 6 styles`} onPress={() => router.push('/templates')} />
        <LedgerRow icon="pricetags-outline" tone="success" title="Items & services" meta="Saved prices, added in one tap" onPress={() => router.push('/items')} />
        <LedgerRow icon="card-outline" tone="success" title="Payment methods" meta="Bank, wallet or cash details for invoices" onPress={() => router.push({ pathname: '/texts', params: { kind: 'payment' } })} />
        <LedgerRow icon="reader-outline" tone="neutral" title="Terms & notes" meta="Your usual terms, added in one tap" onPress={() => router.push({ pathname: '/texts', params: { kind: 'terms' } })} />
        <LedgerRow icon="create-outline" tone="info" title="Signature" meta="Draw once, printed on every PDF" onPress={() => router.push('/signatures')} />
        <LedgerRow icon="document-text-outline" tone="info" title="Documents & numbering" meta={`Payment terms ${ws.payment_terms_days} days · quotes valid ${ws.quote_validity_days} days`} onPress={() => router.push('/settings/documents')} />
        <LedgerRow icon="globe-outline" tone="neutral" title="Currency & time zone" meta={`${currencyLabel(ws.currency)} · ${timeZoneLabel(ws.timezone)}`} onPress={() => router.push('/settings/region')} divider={false} />
      </ListGroup>

      <ListGroup title="App">
        <View style={{ paddingVertical: space.md }}>
          <Segmented<ThemePreference>
            value={settings.theme}
            onChange={(v) => setSetting(db, 'theme', v)}
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />
        </View>
        <LedgerRow icon="contrast-outline" tone="neutral" title="Appearance" meta="Theme, haptics and motion" onPress={() => router.push('/settings/appearance')} />
        <LedgerRow
          icon={perm === 'granted' ? 'notifications-outline' : 'notifications-off-outline'}
          tone={perm === 'denied' ? 'warning' : 'primary'}
          title="Reminders & notifications"
          meta={perm === 'granted' ? 'On' : perm === 'denied' ? 'Blocked in system settings' : 'Not enabled yet'}
          valueColor={perm === 'denied' ? 'warning' : undefined}
          onPress={() => router.push('/settings/reminders')}
        />
        <LedgerRow icon="mic-outline" tone="primary" title="Capture & voice" meta={settings.storeAssistantHistory ? 'History on' : 'History off'} onPress={() => router.push('/settings/capture')} divider={false} />
      </ListGroup>

      <ListGroup title="Plan & data">
        <LedgerRow
          icon="star-outline"
          tone="warning"
          title={purchasesSupported() ? 'Billing' : 'Plan & usage'}
          meta={u ? `${purchasesSupported() || settings.plan === 'pro' ? plan.name : 'Beta'} · ${u.issuedThisMonth} issued this month · ${u.activeCustomers} customers` : plan.name}
          onPress={() => router.push('/settings/billing')}
        />
        <LedgerRow icon="pricetags-outline" tone="info" title="Plans" meta="What Free and Pro include" onPress={() => router.push('/plans')} />
        <LedgerRow
          icon="cloud-download-outline"
          tone="info"
          title="Data & backup"
          meta={settings.lastExport ? `Last export ${formatInstant(settings.lastExport.at, ws.timezone, ws.locale, { day: 'numeric', month: 'short' })}` : 'No backup yet'}
          valueColor={settings.lastExport ? undefined : 'warning'}
          value={settings.lastExport ? null : 'Back up'}
          onPress={() => router.push('/settings/data')}
        />
        <LedgerRow icon="shield-checkmark-outline" tone="success" title="Privacy" meta="What's stored, permissions, deletion" onPress={() => router.push('/settings/privacy')} divider={false} />
      </ListGroup>

      <ListGroup title="Support">
        <LedgerRow icon="help-circle-outline" tone="neutral" title="Help & support" onPress={() => router.push('/settings/help')} />
        {canRate ? <LedgerRow icon="star-outline" tone="warning" title="Rate Opero" meta="Leave a review on Google Play" onPress={() => openStoreListing().catch(() => {})} /> : null}
        <LedgerRow icon="gift-outline" tone="success" title="Invite a friend" meta="Share Opero with another business owner" onPress={() => inviteFriend(ws.name).catch(() => {})} />
        <LedgerRow icon="chatbubble-ellipses-outline" tone="neutral" title="Send feedback" meta="Ideas, problems, features you need" onPress={() => sendFeedback().catch(() => {})} />
        <LedgerRow icon="reader-outline" tone="neutral" title="Terms & licences" onPress={() => router.push('/settings/legal')} />
        <LedgerRow icon="information-circle-outline" tone="neutral" title="About Opero" onPress={() => router.push('/settings/about')} divider={false} />
      </ListGroup>

      <View style={{ alignItems: 'center', gap: space.xs, paddingVertical: space.lg }}>
        <Wordmark size={22} color="textMuted" />
        <Text variant="caption" color="textMuted">Version {Constants.expoConfig?.version ?? '—'} · Local workspace on this device</Text>
      </View>
    </Screen>
  );
}
