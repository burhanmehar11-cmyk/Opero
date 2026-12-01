import { router } from 'expo-router';
import { Switch, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ListRow } from '@/components/list-row';
import { Group } from '@/components/section';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { clearAssistantHistory } from '@/features/assistant/confirm';
import { eraseAllData } from '@/features/backup/backup';
import { cancelAllReminders } from '@/features/notifications/reminders';
import { setSetting } from '@/features/settings/repo';
import { useAction } from '@/hooks/use-action';
import { confirm } from '@/lib/confirm';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { space } from '@/theme/tokens';

export default function Privacy() {
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const { colors } = useTheme();

  const [erase, erasing] = useAction(async () => {
    const first = await confirm({ title: 'Delete all data?', message: 'This permanently deletes your business profile, customers, notes, tasks, quotes, invoices, payments and settings from this device.', confirmLabel: 'Continue', destructive: true });
    if (!first) return;
    const second = await confirm({ title: 'Are you sure?', message: "This can't be undone. Export a backup first if you might need your records (for example, for tax).", confirmLabel: 'Delete everything', destructive: true });
    if (!second) return;
    await cancelAllReminders();
    await eraseAllData(db);
    router.replace('/onboarding');
  });

  const [clear] = useAction(async () => {
    if (await confirm({ title: 'Clear capture history?', confirmLabel: 'Clear', destructive: true })) await clearAssistantHistory(db, ws.id);
  });

  return (
    <Screen>
      <Card style={{ gap: space.sm }}>
        <Text variant="heading">Where your data is</Text>
        <Text variant="callout" color="textMuted">
          Everything you enter is stored in Opero’s database on this device. This version has no Opero account, no cloud servers and no analytics — nothing is uploaded unless you export or share it yourself.
        </Text>
      </Card>
      <Group title="Voice capture">
        <ListRow icon="mic-outline" title="How voice works" subtitle="Speech is converted to text by your device. Where supported, recognition runs on-device; otherwise Apple's or Google's speech service may process the audio. Opero never stores recordings." />
      </Group>
      <Group title="Capture history" footer="When off, Opero still keeps a record of what was created, but not your words.">
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: space.md, gap: space.md }}>
          <Text variant="body" style={{ flex: 1 }}>Keep what I type or say</Text>
          <Switch value={settings.storeAssistantHistory} onValueChange={(v) => setSetting(db, 'storeAssistantHistory', v)} trackColor={{ true: colors.primary, false: colors.borderStrong }} accessibilityLabel="Keep capture history" />
        </View>
        <ListRow icon="trash-outline" title="Clear capture history" onPress={clear} />
      </Group>
      <Group title="Permissions">
        <ListRow icon="notifications-outline" title="Notifications" subtitle="Only for reminders you set. Asked the first time you add one." />
        <ListRow icon="mic-outline" title="Microphone & speech" subtitle="Only while you tap the mic in Capture." />
        <ListRow icon="images-outline" title="Photos" subtitle="Only if you choose a logo." />
      </Group>
      <Group title="Your data">
        <ListRow icon="cloud-download-outline" title="Export your data" subtitle="Backup file with every record" onPress={() => router.push('/settings/backup')} />
      </Group>
      <Card style={{ gap: space.md }}>
        <Text variant="heading">Delete all data</Text>
        <Text variant="callout" color="textMuted">There is no Opero account to delete in this version. Deleting your data removes everything Opero stored on this device and cancels scheduled reminders.</Text>
        <Button title="Delete all data" variant="danger" loading={erasing} onPress={erase} />
      </Card>
    </Screen>
  );
}
