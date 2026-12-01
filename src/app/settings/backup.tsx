import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { Banner } from '@/components/states';
import { Text } from '@/components/text';
import { exportBackup, readBackup, restoreBackup } from '@/features/backup/backup';
import { cancelAllReminders, reconcileReminders } from '@/features/notifications/reminders';
import { getWorkspace } from '@/features/workspace/repo';
import { useAction } from '@/hooks/use-action';
import { confirm } from '@/lib/confirm';
import { formatInstant, todayLocal } from '@/lib/dates';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

export default function Backup() {
  const db = useDb();
  const ws = useWorkspace();

  const [doExport, exporting] = useAction(async () => {
    const backup = await exportBackup(db, Constants.expoConfig?.version ?? 'unknown');
    const file = new File(Paths.cache, `opero-backup-${todayLocal(ws.timezone)}.json`);
    if (file.exists) file.delete();
    file.create();
    file.write(JSON.stringify(backup));
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save Opero backup', UTI: 'public.json' });
  }, `Couldn't export`);

  const [doRestore, restoring] = useAction(async () => {
    const pick = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
    if (pick.canceled || !pick.assets[0]) return;
    const text = await new File(pick.assets[0].uri).text();
    const { backup, summary } = readBackup(text);
    const ok = await confirm({
      title: 'Replace all data on this device?',
      message: `Backup of “${summary.workspaceName}” from ${formatInstant(summary.exportedAt, ws.timezone, ws.locale)}: ${summary.customers} customers, ${summary.documents} documents, ${summary.tasks} tasks.\n\nEverything currently in Opero on this device will be replaced. Export a backup first if you might need it.`,
      confirmLabel: 'Replace and restore',
      destructive: true,
    });
    if (!ok) return;
    await cancelAllReminders();
    await restoreBackup(db, backup);
    const restored = await getWorkspace(db);
    if (restored) await reconcileReminders(db, restored.id);
    await confirm({ title: 'Restore complete', message: 'Your data has been restored. Reminders have been rescheduled where permission allows.', confirmLabel: 'OK' });
    router.replace('/(tabs)');
  }, `Couldn't restore`);

  return (
    <Screen>
      <Banner tone="warning" icon="phone-portrait-outline" title="Your data lives on this device" message="If you lose or reset your phone without a backup, your Opero data can't be recovered. Export regularly and keep the file somewhere safe." />
      <Card style={{ gap: space.md }}>
        <Text variant="heading">Export backup</Text>
        <Text variant="callout" color="textMuted">Creates a file with all your customers, notes, tasks, quotes, invoices, payments and settings. It contains business and customer information — store it securely.</Text>
        <Button title="Export backup file" icon="share-outline" loading={exporting} onPress={doExport} />
      </Card>
      <Card style={{ gap: space.md }}>
        <Text variant="heading">Restore from backup</Text>
        <Text variant="callout" color="textMuted">The file is checked before anything changes. If it’s invalid or incomplete, nothing is replaced.</Text>
        <Button title="Choose backup file" icon="folder-open-outline" variant="secondary" loading={restoring} onPress={doRestore} />
      </Card>
      <Text variant="caption" color="textMuted">Cloud backup and sync across devices are planned as an optional add-on. They are not part of this version.</Text>
    </Screen>
  );
}
