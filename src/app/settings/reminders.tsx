import { useEffect, useState } from 'react';
import { AppState, Linking, Switch, View } from 'react-native';

import { Button } from '@/components/button';
import { InfoNote, PageHeader, RadioOption, SectionTitle } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Banner } from '@/components/states';
import { DEFAULT_INVOICE_ALERTS, INVOICE_ALERT_OPTIONS, reconcileInvoiceAlerts } from '@/features/notifications/invoice-alerts';
import { reminderPermission, requestReminderPermission, type PermissionState } from '@/features/notifications/reminders';
import { setSetting } from '@/features/settings/repo';
import { useDb } from '@/providers/database-provider';
import { Text } from '@/components/text';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

const LEAD = [
  { value: -1, label: 'No reminder' },
  { value: 0, label: 'At the due time' },
  { value: 15, label: '15 minutes before' },
  { value: 60, label: '1 hour before' },
  { value: 1440, label: '1 day before' },
];
const DUE_TIMES = [8 * 60, 9 * 60, 10 * 60, 13 * 60, 17 * 60];

function ToggleRow({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 }}>
      <View style={{ flex: 1 }}>
        <Text variant="body">{label}</Text>
        {hint ? <Text variant="caption" color="textMuted">{hint}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.borderStrong }} accessibilityLabel={label} />
    </View>
  );
}

export default function Reminders() {
  const db = useDb();
  const settings = useSettings();
  const [perm, setPerm] = useState<PermissionState>('undetermined');
  useEffect(() => {
    reminderPermission().then(setPerm);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && reminderPermission().then(setPerm));
    return () => sub.remove();
  }, []);
  const { colors } = useTheme();
  const ws = useWorkspace();
  const setAlerts = async (offsets: number[]) => {
    if (offsets.length && perm !== 'granted') setPerm(await requestReminderPermission());
    await setSetting(db, 'invoiceAlerts', offsets);
    await reconcileInvoiceAlerts(db, ws);
  };
  const hhmm = (m: number) => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}`;

  return (
    <Screen>
      <PageHeader title="Reminders & notifications" />
      {perm === 'granted' ? (
        <InfoNote icon="notifications-outline">Notifications are on. Reminders are scheduled on this device only.</InfoNote>
      ) : perm === 'denied' ? (
        <Banner tone="warning" icon="notifications-off-outline" title="Notifications are blocked" message="Tasks still appear on Today and in Tasks, but no alert will sound. You can allow notifications in system settings." action="Open Settings" onAction={() => Linking.openSettings()} />
      ) : (
        <View style={{ gap: space.sm }}>
          <InfoNote icon="notifications-outline">Opero only notifies you about reminders you set. Your phone will ask for permission.</InfoNote>
          <Button title="Allow notifications" onPress={async () => setPerm(await requestReminderPermission())} />
        </View>
      )}
      <SectionTitle title="Invoice due dates" />
      <View style={[{ gap: space.xs, borderRadius: radius.lg, padding: space.lg, borderWidth: 1 }, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        <ToggleRow
          label="Notify me about due invoices"
          hint="Only you are notified, at 9:00. Customers are never contacted."
          value={settings.invoiceAlerts.length > 0}
          onChange={(on) => setAlerts(on ? DEFAULT_INVOICE_ALERTS : [])}
        />
        {settings.invoiceAlerts.length
          ? INVOICE_ALERT_OPTIONS.map((o) => (
              <ToggleRow
                key={o.offset}
                label={o.label}
                value={settings.invoiceAlerts.includes(o.offset)}
                onChange={(on) => setAlerts(on ? [...settings.invoiceAlerts, o.offset].sort((a, b) => a - b) : settings.invoiceAlerts.filter((x) => x !== o.offset))}
              />
            ))
          : null}
      </View>
      <SectionTitle title="Default reminder for new tasks" />
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        {LEAD.map((o) => (
          <RadioOption key={o.value} label={o.label} selected={settings.defaultReminderMinutes === o.value} onPress={() => setSetting(db, 'defaultReminderMinutes', o.value)} />
        ))}
      </View>
      <SectionTitle title="When a date has no time" />
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        {DUE_TIMES.map((m) => (
          <RadioOption key={m} label={hhmm(m)} selected={settings.defaultDueMinutes === m} onPress={() => setSetting(db, 'defaultDueMinutes', m)} />
        ))}
      </View>
      <InfoNote icon="information-circle-outline">Delivery depends on your phone: Focus modes, battery saving and permissions can delay or silence reminders. Overdue tasks always show on Today.</InfoNote>
    </Screen>
  );
}
