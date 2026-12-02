import { useEffect, useState } from 'react';
import { AppState, Linking, View } from 'react-native';

import { Button } from '@/components/button';
import { InfoNote, PageHeader, RadioOption, SectionTitle } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Banner } from '@/components/states';
import { reminderPermission, requestReminderPermission, type PermissionState } from '@/features/notifications/reminders';
import { setSetting } from '@/features/settings/repo';
import { useDb } from '@/providers/database-provider';
import { useSettings } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

const LEAD = [
  { value: -1, label: 'No reminder' },
  { value: 0, label: 'At the due time' },
  { value: 15, label: '15 minutes before' },
  { value: 60, label: '1 hour before' },
  { value: 1440, label: '1 day before' },
];
const DUE_TIMES = [8 * 60, 9 * 60, 10 * 60, 13 * 60, 17 * 60];

export default function Reminders() {
  const db = useDb();
  const settings = useSettings();
  const [perm, setPerm] = useState<PermissionState>('undetermined');
  useEffect(() => {
    reminderPermission().then(setPerm);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && reminderPermission().then(setPerm));
    return () => sub.remove();
  }, []);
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
