import { router } from 'expo-router';
import { Linking, View } from 'react-native';

import { InfoNote, TextLink, LedgerRow, PageHeader, SectionTitle } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { PRIVACY_POLICY } from '@/features/settings/legal';

export default function Privacy() {
  return (
    <Screen>
      <PageHeader title="Privacy" />
      <InfoNote icon="phone-portrait-outline">Everything you enter stays in Opero’s database on this device. There is no Opero account, cloud server, AI service, analytics or advertising tracker in this version.</InfoNote>
      <View>
        <SectionTitle title="Permissions" />
        <LedgerRow icon="mic-outline" title="Microphone & speech" meta="Only while you record in Capture. Asked the first time you choose Record." />
        <LedgerRow icon="notifications-outline" title="Notifications" meta="Only for reminders you set. Asked the first time you add one." />
        <LedgerRow icon="images-outline" title="Photos" meta="Only if you choose a logo." divider={false} />
      </View>
      <View>
        <SectionTitle title="Your data" />
        <LedgerRow icon="cloud-download-outline" title="Export everything" meta="A backup file with every record" onPress={() => router.push('/settings/data')} />
        <LedgerRow icon="time-outline" title="Capture history" meta="Turn off or clear what you typed or said" onPress={() => router.push('/settings/capture')} />
        <LedgerRow icon="trash-outline" title="Delete all data" meta="There’s no account to delete — this removes everything on this device" onPress={() => router.push('/settings/data')} divider={false} />
      </View>
      <SectionTitle title="Privacy policy" />
      {PRIVACY_POLICY.map(([h, b]) => (
        <View key={h} style={{ gap: 4 }}>
          <Text variant="bodyStrong">{h}</Text>
          <Text variant="callout" color="textMuted">{b}</Text>
        </View>
      ))}
      <TextLink label="Read the full policy at operopro.app" onPress={() => Linking.openURL('https://operopro.app/privacy.html')} />
    </Screen>
  );
}
