import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { InfoNote, PageHeader, SectionTitle, SummaryRow, TextLink } from '@/components/ledger';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { Banner } from '@/components/states';
import { Text } from '@/components/text';
import { eraseAllData, exportBackup, readBackup, restoreBackup, type Backup, type BackupSummary } from '@/features/backup/backup';
import { cancelAllReminders, reconcileReminders } from '@/features/notifications/reminders';
import { setSetting } from '@/features/settings/repo';
import { getWorkspace } from '@/features/workspace/repo';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { confirm } from '@/lib/confirm';
import { formatInstant, todayLocal } from '@/lib/dates';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

type Counts = { customers: number; documents: number; tasks: number };

export default function DataAndBackup() {
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const [pending, setPending] = useState<{ backup: Backup; summary: BackupSummary } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const current = useLiveQuery(
    () => db.get<Counts>('SELECT (SELECT COUNT(*) FROM customers) AS customers, (SELECT COUNT(*) FROM documents) AS documents, (SELECT COUNT(*) FROM tasks) AS tasks'),
    ['customers', 'documents', 'tasks'],
    [db],
  );

  const [doExport, exporting] = useAction(async () => {
    const backup = await exportBackup(db, Constants.expoConfig?.version ?? 'unknown');
    const file = new File(Paths.cache, `opero-backup-${todayLocal(ws.timezone)}.json`);
    if (file.exists) file.delete();
    file.create();
    file.write(JSON.stringify(backup));
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save Opero backup', UTI: 'public.json' });
    await setSetting(db, 'lastExport', { at: new Date().toISOString(), customers: backup.data.customers.length, documents: backup.data.documents.length, tasks: backup.data.tasks.length });
  }, `Couldn't export`);

  // Step 1: dry run — validate and preview before anything changes.
  const [choose, choosing] = useAction(async () => {
    setProblem(null);
    setPending(null);
    const pick = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
    if (pick.canceled || !pick.assets[0]) return;
    try {
      setPending(readBackup(await new File(pick.assets[0].uri).text()));
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'That file could not be read.');
    }
  });

  // Step 2: explicit confirmation, then one atomic replacement.
  const [restore, restoring] = useAction(async () => {
    if (!pending) return;
    const ok = await confirm({
      title: 'Replace this workspace?',
      message: `“${ws.name}” on this device will be replaced by “${pending.summary.workspaceName}”. Export a backup first if you might need the current data.`,
      confirmLabel: 'Replace and restore',
      destructive: true,
    });
    if (!ok) return;
    await cancelAllReminders();
    await restoreBackup(db, pending.backup);
    const restored = await getWorkspace(db);
    if (restored) await reconcileReminders(db, restored.id);
    setPending(null);
    await confirm({ title: 'Restore complete', message: 'Records restored. Future reminders were rescheduled where notifications are allowed. Pro access is restored separately from Billing.', confirmLabel: 'OK' });
    router.replace('/(tabs)');
  }, `Couldn't restore`);

  const [reset] = useAction(async () => {
    if (!(await confirm({ title: 'Reset this device?', message: 'Deletes the business profile, customers, documents, payments, tasks and settings stored in Opero on this device.', confirmLabel: 'Continue', destructive: true }))) return;
    if (!(await confirm({ title: 'This can’t be undone', message: 'Export a backup first if you might need these records (for example for tax). Subscriptions are managed by the store and are not affected.', confirmLabel: 'Delete everything', destructive: true }))) return;
    await cancelAllReminders();
    await eraseAllData(db);
    router.replace('/onboarding');
  });

  const last = settings.lastExport;
  return (
    <Screen footer={<Button title="Export business backup" size="lg" fullWidth loading={exporting} onPress={doExport} />}>
      <PageHeader title="Data & backup" subtitle="Your business records are stored on this device." />
      <Card style={{ gap: space.xs }}>
        <Text variant="overline" color="textMuted">Last successful export</Text>
        {last ? (
          <>
            <Text variant="heading">{formatInstant(last.at, ws.timezone, ws.locale, { day: 'numeric', month: 'long', year: 'numeric' })}</Text>
            <Text variant="callout" color="textMuted">{last.customers} customers · {last.documents} documents · {last.tasks} tasks</Text>
          </>
        ) : (
          <Text variant="bodyStrong" color="warning">Never — export one now</Text>
        )}
      </Card>
      {current.data ? <Text variant="caption" color="textMuted">On this device now: {current.data.customers} customers · {current.data.documents} documents · {current.data.tasks} tasks.</Text> : null}
      <InfoNote icon="phone-portrait-outline">If this phone is lost or reset without a backup, these records can’t be recovered. Keep the backup file somewhere safe — it contains customer details.</InfoNote>

      <View style={{ gap: space.sm }}>
        <SectionTitle title="Restore business data" />
        <Text variant="body" color="textMuted">Choose an Opero backup to preview which records it would replace. Nothing changes until you confirm.</Text>
        <TextLink label={choosing ? 'Reading…' : 'Choose backup file'} onPress={choose} />
        {problem ? <Banner tone="danger" icon="alert-circle-outline" title="This backup can’t be used" message={`${problem} Your current data is unchanged.`} /> : null}
        {pending && current.data ? (
          <Card style={{ gap: space.sm }}>
            <Text variant="bodyStrong">Backup of “{pending.summary.workspaceName}”</Text>
            <Text variant="caption" color="textMuted">Exported {formatInstant(pending.summary.exportedAt, ws.timezone, ws.locale)}</Text>
            <SummaryRow label="Customers" value={`${current.data.customers} → ${pending.summary.customers}`} />
            <SummaryRow label="Documents" value={`${current.data.documents} → ${pending.summary.documents}`} />
            <SummaryRow label="Tasks" value={`${current.data.tasks} → ${pending.summary.tasks}`} />
            <Text variant="caption" color="textMuted">Policy: the backup replaces everything on this device (no merging). IDs, amounts, statuses and links are preserved.</Text>
            <Button title="Replace with this backup" variant="danger" loading={restoring} onPress={restore} />
            <Button title="Cancel" variant="link" onPress={() => setPending(null)} />
          </Card>
        ) : null}
      </View>
      <Text variant="callout" color="textMuted">For Pro access after reinstalling, open Billing and choose Restore purchases.</Text>
      <View style={{ gap: space.sm }}>
        <SectionTitle title="Reset" />
        <TextLink label="Delete all data on this device" onPress={reset} />
      </View>
    </Screen>
  );
}
