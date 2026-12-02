import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import { useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { InfoNote, PageHeader, SectionTitle } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { SCHEMA_VERSION } from '@/db/schema';
import { useTheme } from '@/theme/theme-provider';
import { space } from '@/theme/tokens';

const FAQ: [string, string][] = [
  ['How do I make a quote and a reminder at once?', 'Tap Capture and type or say, for example, “Quote Sarah Malik USD 750 for brand identity design and remind me Friday at 10 AM to follow up.” Review both actions, then confirm.'],
  ['Does Opero send emails or invoices?', 'No. Share the PDF or copy an email draft yourself, then tap “Mark as sent” if you want to record it. Sharing alone never marks anything as sent.'],
  ['I made a mistake on an issued invoice', 'Issued documents are locked so your records stay trustworthy. Duplicate it to make a corrected draft, then void the original (reverse any payments first).'],
  ['A payment was recorded twice', 'Open the invoice, tap the payment in Payment history and choose Reverse. The original stays in the history next to the correction.'],
  ['Why didn’t a reminder appear?', 'Check More → Reminders & notifications. Focus modes and battery saving can delay alerts; overdue tasks always appear on Today.'],
  ['How do I move to a new phone?', 'Export a backup in More → Data & backup, then restore it on the new phone. Pro access is restored separately from Billing.'],
  ['Why is recording unavailable?', 'Voice needs the full Opero app build and a device speech service. In preview apps like Expo Go, type instead — everything else works the same.'],
];

export default function Help() {
  const { colors } = useTheme();
  const [open, setOpen] = useState<number | null>(0);
  const [copied, setCopied] = useState(false);
  // Diagnostics contain no business or customer data.
  const diagnostics = `Opero ${Constants.expoConfig?.version ?? '?'} · schema v${SCHEMA_VERSION} · ${Platform.OS} ${String(Platform.Version)}`;
  return (
    <Screen>
      <PageHeader title="Help & support" />
      <View>
        {FAQ.map(([q, a], i) => (
          <View key={q} style={{ borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === i }} onPress={() => setOpen(open === i ? null : i)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, minHeight: 52 }}>
              <Text variant="bodyStrong" style={{ flex: 1 }}>{q}</Text>
              <Icon name={open === i ? 'chevron-up' : 'chevron-down'} size={18} color="textMuted" />
            </Pressable>
            {open === i ? <Text variant="callout" color="textMuted" style={{ paddingBottom: space.md }}>{a}</Text> : null}
          </View>
        ))}
      </View>
      <SectionTitle title="Contact support" />
      <Button title="Email support@operopro.app" icon="mail-outline" onPress={() => Linking.openURL(`mailto:support@operopro.app?subject=${encodeURIComponent('Opero support')}&body=${encodeURIComponent(`\n\n—\n${diagnostics}`)}`)} />
      <Button title="Open operopro.app/support" variant="link" onPress={() => Linking.openURL('https://operopro.app/support.html')} />
      <InfoNote icon="information-circle-outline">Your email includes the diagnostic line below. It contains no business or customer data.</InfoNote>
      <Text variant="mono" color="textMuted">{diagnostics}</Text>
      <Button title={copied ? 'Copied' : 'Copy diagnostic info'} variant="secondary" icon="copy-outline" onPress={async () => { await Clipboard.setStringAsync(diagnostics); setCopied(true); }} />
      <Text variant="caption" color="textMuted">Billing questions (subscriptions, refunds) are handled by the App Store or Google Play. Business data is recovered from your own backup file.</Text>
    </Screen>
  );
}
