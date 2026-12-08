import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';

import { LedgerRow, PageHeader, SectionTitle } from '@/components/ledger';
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
import { space } from '@/theme/tokens';

export default function More() {
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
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

      <View>
        <SectionTitle title="Business" />
        <LedgerRow icon="briefcase-outline" tone="primary" title="Business profile" meta={ws.logo_uri ? `${ws.name} · logo added` : `${ws.name} · add your logo`} onPress={() => router.push('/settings/business')} />
        <LedgerRow icon="document-text-outline" tone="info" title="Documents & numbering" meta={`Payment terms ${ws.payment_terms_days} days · quotes valid ${ws.quote_validity_days} days`} onPress={() => router.push('/settings/documents')} />
        <LedgerRow icon="globe-outline" tone="neutral" title="Currency & time zone" meta={`${currencyLabel(ws.currency)} · ${timeZoneLabel(ws.timezone)}`} onPress={() => router.push('/settings/region')} />
      </View>

      <View>
        <SectionTitle title="Money" />
        <LedgerRow icon="cash-outline" tone="success" title="Get paid" meta="Overdue invoices, deposits and quotes to chase" onPress={() => router.push('/chase')} />
        <LedgerRow icon="wallet-outline" tone="warning" title="Expenses" meta="Costs and receipts" onPress={() => router.push('/expenses')} />
        <LedgerRow icon="stats-chart-outline" tone="info" title="Reports" meta="Profit, tax totals and CSV export" onPress={() => router.push('/reports')} />
        <LedgerRow icon="repeat-outline" tone="primary" title="Recurring invoices" onPress={() => router.push('/recurring')} />
        <LedgerRow icon="calculator-outline" tone="success" title="Business tools" meta="Profit margin, hourly rate, break-even and tax" onPress={() => router.push('/tools')} />
      </View>

      <View>
        <SectionTitle title="Work" />
        <LedgerRow icon="checkbox-outline" tone="success" title="Tasks & follow-ups" onPress={() => router.push('/tasks')} />
        <LedgerRow icon="search-outline" tone="neutral" title="Search records" onPress={() => router.push('/search')} />
        <LedgerRow icon="time-outline" tone="neutral" title="Capture history" onPress={() => router.push('/history')} />
        <LedgerRow icon="mail-outline" tone="info" title="Email drafts" meta="Follow-ups, payment reminders, thank-yous" onPress={() => router.push('/email')} />
      </View>

      <View style={{ gap: space.sm }}>
        <SectionTitle title="Theme" />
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

      <View>
        <SectionTitle title="Preferences" />
        <LedgerRow icon="contrast-outline" tone="neutral" title="Appearance" meta="Theme, haptics and motion" onPress={() => router.push('/settings/appearance')} />
        <LedgerRow
          icon={perm === 'granted' ? 'notifications-outline' : 'notifications-off-outline'}
          tone={perm === 'denied' ? 'warning' : 'primary'}
          title="Reminders & notifications"
          meta={perm === 'granted' ? 'On' : perm === 'denied' ? 'Blocked in system settings' : 'Not enabled yet'}
          valueColor={perm === 'denied' ? 'warning' : undefined}
          onPress={() => router.push('/settings/reminders')}
        />
        <LedgerRow icon="mic-outline" tone="primary" title="Capture & voice" meta={settings.storeAssistantHistory ? 'History on' : 'History off'} onPress={() => router.push('/settings/capture')} />
      </View>

      <View>
        <SectionTitle title="Account" />
        <LedgerRow
          icon="star-outline"
          tone="warning"
          title={purchasesSupported() ? 'Billing' : 'Plan & usage'}
          meta={u ? `${purchasesSupported() ? plan.name : 'Beta'} · ${u.issuedThisMonth} issued this month · ${u.activeCustomers} customers` : plan.name}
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
        <LedgerRow icon="shield-checkmark-outline" tone="success" title="Privacy" meta="What's stored, permissions, deletion" onPress={() => router.push('/settings/privacy')} />
      </View>

      <View>
        <SectionTitle title="Support" />
        <LedgerRow icon="help-circle-outline" tone="neutral" title="Help & support" onPress={() => router.push('/settings/help')} />
        <LedgerRow icon="reader-outline" tone="neutral" title="Terms & licences" onPress={() => router.push('/settings/legal')} />
        <LedgerRow icon="information-circle-outline" tone="neutral" title="About Opero" onPress={() => router.push('/settings/about')} divider={false} />
      </View>

      <View style={{ alignItems: 'center', gap: space.xs, paddingVertical: space.lg }}>
        <Wordmark size={22} color="textMuted" />
        <Text variant="caption" color="textMuted">Version {Constants.expoConfig?.version ?? '—'} · Local workspace on this device</Text>
      </View>
    </Screen>
  );
}
