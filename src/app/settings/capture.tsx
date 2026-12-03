import { router } from 'expo-router';
import { Switch, View } from 'react-native';

import { InfoNote, LedgerRow, PageHeader, SectionTitle } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { clearAssistantHistory } from '@/features/assistant/confirm';
import { isAiConfigured } from '@/features/assistant/gemini-provider';
import { setSetting } from '@/features/settings/repo';
import { speechAvailability } from '@/features/voice/speech';
import { useAction } from '@/hooks/use-action';
import { confirm } from '@/lib/confirm';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { space } from '@/theme/tokens';

export default function CaptureSettings() {
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const { colors } = useTheme();
  const voice = speechAvailability();
  const aiReady = isAiConfigured();
  const aiOn = settings.aiEnabled && aiReady;
  const [toggleAi] = useAction(async (on: boolean) => {
    if (on) {
      const ok = await confirm({
        title: 'Turn on Opero AI?',
        message: 'What you type or say in Capture is sent to Opero’s server and to Google Gemini to understand it. Opero uses Gemini’s free service, so Google may use this text to improve its products and people at Google may review it. Don’t include passwords, card numbers or anything private. Your customer list, documents and money records stay on this phone, and you still review everything before it’s saved.',
        confirmLabel: 'Turn on',
      });
      if (ok) await setSetting(db, 'aiEnabled', true);
    } else {
      await setSetting(db, 'aiEnabled', false);
    }
  });
  const [clear] = useAction(async () => {
    if (await confirm({ title: 'Clear capture history?', message: 'Removes your past instructions. The records they created are kept.', confirmLabel: 'Clear', destructive: true })) await clearAssistantHistory(db, ws.id);
  });
  return (
    <Screen>
      <PageHeader title="Capture & voice" />
      <InfoNote icon="shield-checkmark-outline">
        {aiOn
          ? 'Capture sends your words to Opero AI to understand them. If it’s unavailable, the built-in parser on this device takes over. You always review before anything is saved.'
          : 'Capture understands your words with Opero’s built-in parser on this device. No AI service is used and nothing is sent anywhere. You always review before anything is saved.'}
      </InfoNote>
      <SectionTitle title="Opero AI (beta)" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 }}>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">Understand with AI</Text>
          <Text variant="callout" color="textMuted">
            {aiReady
              ? 'Handles longer, messier instructions and other languages. Uses Google Gemini’s free service through Opero’s server; Google may use what you type to improve its products. May be busy at times — Capture then works offline.'
              : 'Not available in this version of the app yet.'}
          </Text>
        </View>
        <Switch value={aiOn} disabled={!aiReady} onValueChange={toggleAi} trackColor={{ true: colors.primary, false: colors.borderStrong }} accessibilityLabel="Use Opero AI" />
      </View>
      <SectionTitle title="Voice" />
      <Text variant="body" color="textMuted">
        {voice.available
          ? voice.onDevice
            ? 'Speech is recognised on this device.'
            : 'Your phone’s speech service (Apple or Google) converts speech to text and may process the audio on its servers.'
          : voice.reason}{' '}
        Opero never stores recordings. The microphone is only used while you’re recording.
      </Text>
      <SectionTitle title="History" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 }}>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">Keep what I type or say</Text>
          <Text variant="callout" color="textMuted">When off, Opero still records which records were created, but not your words.</Text>
        </View>
        <Switch value={settings.storeAssistantHistory} onValueChange={(v) => setSetting(db, 'storeAssistantHistory', v)} trackColor={{ true: colors.primary, false: colors.borderStrong }} accessibilityLabel="Keep capture history" />
      </View>
      <View>
        <LedgerRow icon="time-outline" title="View capture history" onPress={() => router.push('/history')} />
        <LedgerRow icon="trash-outline" title="Clear capture history" onPress={clear} divider={false} />
      </View>
      <SectionTitle title="What Capture can do" />
      <Text variant="callout" color="textMuted">Create customers, tasks and reminders, quote and invoice drafts, notes and email drafts; answer “who owes me money?”; search your records. It never sends messages, deletes records or marks invoices paid.</Text>
    </Screen>
  );
}
