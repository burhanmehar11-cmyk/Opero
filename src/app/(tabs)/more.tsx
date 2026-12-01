import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Linking, View } from 'react-native';

import { ListRow } from '@/components/list-row';
import { Logo } from '@/components/logo';
import { Group } from '@/components/section';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Text } from '@/components/text';
import { reminderPermission, requestReminderPermission, type PermissionState } from '@/features/notifications/reminders';
import { setSetting, type ThemePreference } from '@/features/settings/repo';
import { PLANS } from '@/features/billing/plans';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

export default function More() {
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const [perm, setPerm] = useState<PermissionState>('undetermined');

  useEffect(() => {
    reminderPermission().then(setPerm);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && reminderPermission().then(setPerm));
    return () => sub.remove();
  }, []);

  return (
    <Screen topInset>
      <Text variant="title" accessibilityRole="header">More</Text>
      <Group title="Business">
        <ListRow icon="briefcase-outline" title={ws.name} subtitle={`${ws.currency} · ${ws.timezone.replace(/_/g, ' ')}`} onPress={() => router.push('/settings/business')} />
      </Group>
      <Group title="Work">
        <ListRow icon="checkbox-outline" title="Tasks" onPress={() => router.push('/tasks')} />
        <ListRow icon="search-outline" title="Search records" onPress={() => router.push('/search')} />
        <ListRow icon="time-outline" title="Capture history" onPress={() => router.push('/history')} />
        <ListRow icon="mail-outline" title="Email drafts" subtitle="Follow-ups, reminders, thank-yous" onPress={() => router.push('/email')} />
      </Group>
      <Group title="Appearance">
        <View style={{ padding: space.md }}>
          <Segmented<ThemePreference>
            value={settings.theme}
            onChange={(v) => setSetting(db, 'theme', v)}
            options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]}
          />
        </View>
      </Group>
      <Group title="Notifications" footer="Reminders are local notifications on this device. Your phone may delay or silence them (Focus, battery saver).">
        <ListRow
          icon={perm === 'granted' ? 'notifications-outline' : 'notifications-off-outline'}
          title={perm === 'granted' ? 'Reminders on' : perm === 'denied' ? 'Reminders blocked' : 'Reminders not enabled'}
          subtitle={perm === 'granted' ? 'Allowed in system settings' : perm === 'denied' ? 'Open Settings to allow notifications' : 'Tap to allow'}
          onPress={async () => {
            if (perm === 'undetermined') setPerm(await requestReminderPermission());
            else Linking.openSettings();
          }}
        />
      </Group>
      <Group title="Data & privacy">
        <ListRow icon="cloud-download-outline" title="Backup & restore" subtitle="Export a file you control" onPress={() => router.push('/settings/backup')} />
        <ListRow icon="shield-checkmark-outline" title="Privacy & data" subtitle="What's stored, voice, delete data" onPress={() => router.push('/settings/privacy')} />
      </Group>
      <Group title="Plan">
        <ListRow icon="star-outline" title={`${PLANS[settings.plan].name} plan`} subtitle="Usage and Pro features" onPress={() => router.push('/settings/plan')} />
      </Group>
      <Group>
        <ListRow icon="help-circle-outline" title="Help & about" onPress={() => router.push('/settings/about')} />
      </Group>
      <View style={{ alignItems: 'center', gap: space.xs, paddingVertical: space.lg }}>
        <Logo size={22} />
        <Text variant="caption" color="textSubtle">Version {Constants.expoConfig?.version ?? '—'} · Your business, handled.</Text>
      </View>
    </Screen>
  );
}
