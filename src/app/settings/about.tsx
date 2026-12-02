import Constants from 'expo-constants';
import { View } from 'react-native';

import { LogoSymbol, Wordmark } from '@/components/logo';
import { PageHeader, SectionTitle } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { space } from '@/theme/tokens';

export default function About() {
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.lg }}>
        <LogoSymbol size={56} />
        <Wordmark size={34} />
        <Text variant="callout" color="textMuted">Your business, handled.</Text>
        <Text variant="caption" color="textMuted">Version {Constants.expoConfig?.version ?? '—'}</Text>
      </View>
      <PageHeader title="About Opero" />
      <Text variant="body" color="textMuted">Opero is for the solo professional leaving a client conversation with a price agreed and a promise to follow up. Say or type what you agreed; Opero prepares the quote and the reminder, and you decide what’s saved.</Text>
      <SectionTitle title="Principles" />
      {[
        ['Nothing without you', 'Opero proposes; you confirm. It never sends, deletes or marks anything paid on its own.'],
        ['Exact money', 'Totals are calculated in whole cents with a documented rounding policy. Different currencies are never added together.'],
        ['Yours, on your device', 'Works offline with no account. Export a backup whenever you like.'],
      ].map(([h, b]) => (
        <View key={h} style={{ gap: 4 }}>
          <Text variant="bodyStrong">{h}</Text>
          <Text variant="callout" color="textMuted">{b}</Text>
        </View>
      ))}
      <Text variant="caption" color="textMuted">Opero helps you prepare and track documents. It doesn’t give tax, legal or accounting advice.</Text>
    </Screen>
  );
}
