import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Button } from '@/components/button';
import { HeroCard, InfoNote, PageHeader, SummaryRow } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { licenseActive, redeemCode, refreshLicense, removeLicense } from '@/features/billing/web-license';
import { useAction } from '@/hooks/use-action';
import { confirm } from '@/lib/confirm';
import { errorMessage } from '@/lib/errors';
import { formatInstant } from '@/lib/dates';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

/** Enter an Opero Pro code to unlock Pro on this phone, or see the code already in use. */
export default function Redeem() {
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const license = settings.webLicense;
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const when = (iso: string | null) => (iso ? formatInstant(iso, ws.timezone, ws.locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '—');

  const [unlock, unlocking] = useAction(async () => {
    setError(null);
    try {
      await redeemCode(db, code);
      Alert.alert('Opero Pro is on', 'Pro is unlocked on this phone.');
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    }
  });
  const [recheck, rechecking] = useAction(async () => {
    const l = await refreshLicense(db, fetch, Date.now(), true);
    Alert.alert('Checked', l && licenseActive(l) ? 'Your Pro subscription is active.' : 'This code no longer unlocks Pro.');
  });
  const [forget] = useAction(async () => {
    const ok = await confirm({ title: 'Remove code from this phone?', message: 'Pro turns off on this phone. Your subscription isn’t cancelled, and you can enter the code again.', confirmLabel: 'Remove', destructive: true });
    if (ok) await removeLicense(db);
  });

  if (license) {
    const on = licenseActive(license);
    return (
      <Screen>
        <PageHeader title="Opero Pro code" />
        <HeroCard
          overline={on ? 'Pro is on' : 'Pro is off'}
          title={license.period === 'annual' ? 'Yearly plan' : license.period === 'monthly' ? 'Monthly plan' : 'Opero Pro'}
          meta={license.endsAt ? `Ends ${when(license.endsAt)}` : on ? `Renews ${when(license.validUntil)}` : `Status: ${license.status}`}
        />
        <View style={{ gap: space.sm }}>
          <SummaryRow label="Code" value={`${license.code.slice(0, 8)}…${license.code.slice(-4)}`} />
          <SummaryRow label="Last checked" value={formatInstant(license.checkedAt, ws.timezone, ws.locale, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} />
        </View>
        <Text variant="caption" color="textMuted">Opero checks the code about once a day when you’re online. To change or cancel the subscription, use the link in your receipt email.</Text>
        <Button title={rechecking ? 'Checking…' : 'Check now'} variant="secondary" fullWidth onPress={recheck} disabled={rechecking} />
        <Button title="Remove code from this phone" variant="link" fullWidth onPress={forget} />
      </Screen>
    );
  }

  return (
    <Screen
      footer={<Button title={unlocking ? 'Checking…' : 'Unlock Pro'} size="lg" fullWidth loading={unlocking} disabled={!code.trim()} onPress={unlock} />}
    >
      <PageHeader title="Have an Opero Pro code?" subtitle="Enter it to unlock Pro on this phone." />
      <TextField
        label="Code"
        value={code}
        onChangeText={(t) => {
          setCode(t);
          setError(null);
        }}
        placeholder="txn_01…"
        autoCapitalize="none"
        autoCorrect={false}
        hint="Starts with txn_ or sub_. You can paste it."
        error={error}
        onSubmitEditing={unlock}
        returnKeyType="done"
      />
      <InfoNote icon="lock-closed-outline">Opero sends only the code to check it. Your business records stay on this phone.</InfoNote>
    </Screen>
  );
}
