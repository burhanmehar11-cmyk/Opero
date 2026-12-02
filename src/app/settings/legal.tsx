import { View } from 'react-native';

import { InfoNote, PageHeader, SectionTitle, SummaryRow } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { LICENCES, TERMS } from '@/features/settings/legal';

export default function Legal() {
  return (
    <Screen>
      <PageHeader title="Terms & licences" />
      <InfoNote icon="document-text-outline">Draft terms for the beta, pending legal review.</InfoNote>
      <SectionTitle title="Terms of use" />
      {TERMS.map(([h, b]) => (
        <View key={h} style={{ gap: 4 }}>
          <Text variant="bodyStrong">{h}</Text>
          <Text variant="callout" color="textMuted">{b}</Text>
        </View>
      ))}
      <SectionTitle title="Licences" />
      {LICENCES.map(([n, l]) => <SummaryRow key={n} label={n} value={l} />)}
    </Screen>
  );
}
