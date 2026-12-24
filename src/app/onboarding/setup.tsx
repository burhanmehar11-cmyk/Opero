import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { InfoNote } from '@/components/ledger';
import { Wordmark } from '@/components/logo';
import { SelectField } from '@/components/option-sheet';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { limitsEnforced } from '@/features/billing/plans';
import { getSettings, setSetting } from '@/features/settings/repo';
import { BUSINESS_TYPES, createWorkspace, getWorkspace } from '@/features/workspace/repo';
import { useAction } from '@/hooks/use-action';
import { deviceTimeZone } from '@/lib/dates';
import { isAppError } from '@/lib/errors';
import { currencyOptions, deviceCurrency, deviceLocale, timeZoneLabel, timeZoneOptions } from '@/lib/locale';
import { useDb } from '@/providers/database-provider';
import { space } from '@/theme/tokens';

/**
 * Four business details. The form is saved as a draft while you type, so an interrupted
 * setup resumes, and finishing twice never creates two workspaces.
 */
export default function WorkspaceSetup() {
  const db = useDb();
  const [name, setName] = useState('');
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
      }
      loaded.current = true;
    });
  }, [db]);

  useEffect(() => {
    if (!loaded.current) return;
    const t = setTimeout(() => setSetting(db, 'onboardingDraft', { name, businessType: type, currency, timezone }).catch(() => {}), 300);
    return () => clearTimeout(t);
  }, [db, name, type, currency, timezone]);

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
      if (!(await getWorkspace(db))) {
        await createWorkspace(db, { name, business_type: type, currency, locale: deviceLocale(), timezone });
      }
      // US-style regions default to US Letter paper.
      if (/-(US|CA|MX|PH)$/i.test(deviceLocale())) await setSetting(db, 'paper', 'Letter');
      await setSetting(db, 'onboardingDraft', null);
      await setSetting(db, 'onboardingCompleted', true);
      await setSetting(db, 'tipsSeen', [...new Set([...(await getSettings(db)).tipsSeen, 'plans-start'])]);
      // Same order as the store's best invoice apps: Pro offer (closable, only when Pro
      // limits apply), then choose a template.
      if (limitsEnforced()) router.replace({ pathname: '/paywall', params: { from: 'onboarding' } });
      else router.replace('/onboarding/templates');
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
      <SelectField label="Business type" value={type} placeholder="Choose (optional)" options={BUSINESS_TYPES.map((t) => ({ value: t, label: t }))} onChange={setType} />
      <SelectField label="Default currency" value={currency} options={currencies} onChange={setCurrency} searchable hint="Each document can use its own currency." />
      <SelectField label="Business time zone" value={timezone} options={zones} onChange={setTimezone} searchable hint="Used for due dates, reminders and “today”." />
      <InfoNote icon="phone-portrait-outline">Your work is saved on this device. You can export a backup from More.</InfoNote>
    </Screen>
  );
}
