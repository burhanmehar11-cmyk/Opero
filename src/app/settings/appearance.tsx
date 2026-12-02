import { Switch, View } from 'react-native';

import { PageHeader, RadioOption, SectionTitle } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { setSetting, type ThemePreference } from '@/features/settings/repo';
import { useDb } from '@/providers/database-provider';
import { useSettings } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { space } from '@/theme/tokens';

export default function Appearance() {
  const db = useDb();
  const settings = useSettings();
  const { colors } = useTheme();
  const options: { value: ThemePreference; label: string }[] = [
    { value: 'system', label: 'Match system' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];
  return (
    <Screen>
      <PageHeader title="Appearance" />
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        {options.map((o) => (
          <RadioOption key={o.value} label={o.label} selected={settings.theme === o.value} onPress={() => setSetting(db, 'theme', o.value)} />
        ))}
      </View>
      <Text variant="caption" color="textMuted">PDFs you share always use white paper, whatever the theme.</Text>
      <SectionTitle title="Feedback" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 }}>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">Haptics</Text>
          <Text variant="callout" color="textMuted">A light tap when you confirm a capture or finish a task.</Text>
        </View>
        <Switch value={settings.haptics} onValueChange={(v) => setSetting(db, 'haptics', v)} trackColor={{ true: colors.primary, false: colors.borderStrong }} accessibilityLabel="Haptics" />
      </View>
      <Text variant="caption" color="textMuted">Text size follows your phone’s settings. Motion is reduced automatically when Reduce Motion is on.</Text>
    </Screen>
  );
}
