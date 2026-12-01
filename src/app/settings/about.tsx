import Constants from 'expo-constants';
import { View } from 'react-native';

import { Card } from '@/components/card';
import { ListRow } from '@/components/list-row';
import { Logo } from '@/components/logo';
import { Group } from '@/components/section';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { space } from '@/theme/tokens';

const TIPS: [string, string][] = [
  ['Capture anything', 'Tap the round button and type or say it: “Quote Sarah $750 for branding and remind me Friday at 10”. Review the preview, edit, then confirm.'],
  ['Nothing happens without you', 'Opero never sends emails, never marks invoices paid and never deletes records on its own.'],
  ['Drafts → issued', 'Quotes and invoices start as drafts. Issuing assigns the next number and locks the contents. Use duplicate or void to correct.'],
  ['Payments', 'Record payments you receive. Balances and overdue status update instantly.'],
  ['Back up', 'Your data is on this device. Export a backup from More → Backup & restore.'],
];

export default function About() {
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.lg }}>
        <Logo size={34} />
        <Text variant="callout" color="textMuted">Your business, handled.</Text>
        <Text variant="caption" color="textSubtle">Version {Constants.expoConfig?.version ?? '—'}</Text>
      </View>
      <Group title="How Opero works">
        {TIPS.map(([t, s]) => <ListRow key={t} title={t} subtitle={s} />)}
      </Group>
      <Card style={{ gap: space.sm }}>
        <Text variant="heading">Important</Text>
        <Text variant="callout" color="textMuted">Opero helps you prepare and track quotes and invoices. It does not provide tax, legal or accounting advice and does not guarantee that documents meet the requirements of every jurisdiction.</Text>
      </Card>
      <Group title="Credits">
        <ListRow title="Inter and Fraunces typefaces" subtitle="SIL Open Font License 1.1" />
        <ListRow title="Ionicons" subtitle="MIT License" />
      </Group>
    </Screen>
  );
}
