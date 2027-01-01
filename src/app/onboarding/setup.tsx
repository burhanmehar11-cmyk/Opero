import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { InfoNote } from '@/components/ledger';
import { Wordmark } from '@/components/logo';
import { SelectField } from '@/components/option-sheet';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { getSettings, setSetting } from '@/features/settings/repo';
import { chooseLogo } from '@/features/workspace/logo';
import { BUSINESS_TYPES, createWorkspace, getWorkspace, updateWorkspace } from '@/features/workspace/repo';
import { useAction } from '@/hooks/use-action';
import { deviceTimeZone } from '@/lib/dates';
import { isAppError } from '@/lib/errors';
import { currencyOptions, deviceCurrency, deviceLocale, timeZoneLabel, timeZoneOptions } from '@/lib/locale';
import { useDb } from '@/providers/database-provider';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

/**
 * Four business details and an optional logo. The form is saved as a draft while you type, so an interrupted
 * setup resumes, and finishing twice never creates two workspaces.
 */
export default function WorkspaceSetup() {
  const db = useDb();
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [logo, setLogo] = useState<string | null>(null);
  const [type, setType] = useState<string | null>(null);
  const [currency, setCurrency] = useState(deviceCurrency());
  const [timezone, setTimezone] = useState(deviceTimeZone());
  const [error, setError] = useState<string | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    getSettings(db).then((s) => {
      const d = s.onboardingDraft;
      if (d) {
        setName(d.name);
        setType(d.businessType);
        setCurrency(d.currency);
        setTimezone(d.timezone);
        setLogo(d.logoUri ?? null);
      }
      loaded.current = true;
    });
  }, [db]);

  useEffect(() => {
    if (!loaded.current) return;
    const t = setTimeout(() => setSetting(db, 'onboardingDraft', { name, businessType: type, currency, timezone, logoUri: logo }).catch(() => {}), 300);
    return () => clearTimeout(t);
  }, [db, name, type, currency, timezone, logo]);

  const [pickLogo, pickingLogo] = useAction(async () => {
    const uri = await chooseLogo();
    if (uri) setLogo(uri);
  });

  const currencies = useMemo(() => currencyOptions(currency), [currency]);
  const zones = useMemo(() => timeZoneOptions().map((z) => ({ value: z, label: timeZoneLabel(z) })), []);

  const [create, creating] = useAction(async () => {
    if (!name.trim()) {
      setError('Enter your business name');
      return;
    }
    setError(null);
    try {
      // A workspace created by an interrupted earlier attempt is reused, never duplicated.
      const existing = await getWorkspace(db);
      if (!existing) await createWorkspace(db, { name, business_type: type, currency, locale: deviceLocale(), timezone, logo_uri: logo });
      else if (logo && existing.logo_uri !== logo) await updateWorkspace(db, existing.id, { logo_uri: logo });
      // US-style regions default to US Letter paper.
      if (/-(US|CA|MX|PH)$/i.test(deviceLocale())) await setSetting(db, 'paper', 'Letter');
      await setSetting(db, 'onboardingDraft', null);
      await setSetting(db, 'onboardingCompleted', true);
      await setSetting(db, 'tipsSeen', [...new Set([...(await getSettings(db)).tipsSeen, 'plans-start'])]);
      // What Opero does (a sample quote for this trade), then the Pro offer (closable, only
      // when Pro limits apply), then choose a template.
      router.replace('/onboarding/tour');
    } catch (e) {
      if (isAppError(e) && e.code === 'validation') return setError(e.message);
      throw e;
    }
  });

  return (
    <Screen topInset footer={<Button title="Create workspace" size="lg" fullWidth loading={creating} onPress={create} />}>
      <View style={{ gap: space.sm }}>
        <Wordmark size={24} color="textMuted" />
        <Text variant="hero" accessibilityRole="header">Your workspace</Text>
        <Text variant="body" color="textMuted">Use these details on your quotes and invoices. You can change them later.</Text>
      </View>
      <TextField label="Business name" value={name} onChangeText={setName} placeholder="e.g. Fieldwork Studio" autoCapitalize="words" error={error} returnKeyType="done" />
      <View style={styles.logoRow}>
        {logo ? <Image source={{ uri: logo }} style={[styles.logo, { borderColor: colors.border }]} resizeMode="contain" accessibilityLabel="Your logo" /> : <View style={[styles.logo, { borderColor: colors.border, backgroundColor: colors.surfaceSunken }]} />}
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="bodyStrong">Logo <Text variant="callout" color="textMuted">(optional)</Text></Text>
          <Text variant="caption" color="textMuted">Printed at the top of your quotes and invoices.</Text>
        </View>
        <Button title={logo ? 'Change' : 'Add logo'} size="sm" variant="secondary" loading={pickingLogo} onPress={pickLogo} />
      </View>
      <SelectField label="Business type" value={type} placeholder="Choose (optional)" options={BUSINESS_TYPES.map((t) => ({ value: t, label: t }))} onChange={setType} hint="Shows you a sample quote for your kind of work." />
      <SelectField label="Default currency" value={currency} options={currencies} onChange={setCurrency} searchable hint="Each document can use its own currency." />
      <SelectField label="Business time zone" value={timezone} options={zones} onChange={setTimezone} searchable hint="Used for due dates, reminders and “today”." />
      <InfoNote icon="phone-portrait-outline">Your work is saved on this device. You can export a backup from More.</InfoNote>
    </Screen>
  );
}

const styles = StyleSheet.create({
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  logo: { width: 56, height: 56, borderRadius: radius.md, borderWidth: 1 },
});
