import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { SelectField } from '@/components/option-sheet';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { setSetting } from '@/features/settings/repo';
import { BUSINESS_TYPES, createWorkspace } from '@/features/workspace/repo';
import { useAction } from '@/hooks/use-action';
import { deviceTimeZone } from '@/lib/dates';
import { isAppError } from '@/lib/errors';
import { currencyOptions, deviceCurrency, deviceLocale, timeZoneOptions } from '@/lib/locale';
import { parseRateInput } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { space } from '@/theme/tokens';

export default function BusinessSetup() {
  const db = useDb();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [owner, setOwner] = useState('');
  const [type, setType] = useState<string | null>(null);
  const [currency, setCurrency] = useState(deviceCurrency());
  const [timezone, setTimezone] = useState(deviceTimeZone());
  const [tax, setTax] = useState('');
  const [terms, setTerms] = useState('14');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const currencies = useMemo(() => currencyOptions(currency), [currency]);
  const zones = useMemo(() => timeZoneOptions().map((z) => ({ value: z, label: z.replace(/_/g, ' ') })), []);

  const [submit, saving] = useAction(async () => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Enter your business name';
    const taxBp = tax.trim() ? parseRateInput(tax) : 0;
    if (taxBp === null) next.tax = 'Enter a rate between 0 and 100';
    const termsDays = Number(terms || '0');
    if (!Number.isInteger(termsDays) || termsDays < 0 || termsDays > 365) next.terms = 'Enter 0–365 days';
    setErrors(next);
    if (Object.keys(next).length) return;
    try {
      await createWorkspace(db, {
        name, owner_name: owner, business_type: type, currency, locale: deviceLocale(), timezone,
        default_tax_rate_bp: taxBp ?? 0, payment_terms_days: termsDays,
      });
      await setSetting(db, 'onboardingCompleted', true);
      router.replace('/(tabs)');
    } catch (e) {
      if (isAppError(e) && e.code === 'validation' && typeof e.details?.field === 'string') {
        setErrors({ [e.details.field]: e.message });
        return;
      }
      throw e;
    }
  });

  return (
    <Screen
      topInset
      footer={<Button title="Start using Opero" size="lg" fullWidth loading={saving} onPress={submit} />}
      contentStyle={{ paddingTop: insets.top + space.xl, gap: space.xl }}
    >
      <View style={{ gap: space.sm }}>
        <Text variant="overline" color="primary">Step 1 of 1</Text>
        <Text variant="title" accessibilityRole="header">Tell us about your business</Text>
        <Text variant="callout" color="textMuted">
          This appears on your quotes and invoices. You can change everything later in Settings.
        </Text>
      </View>
      <TextField label="Business name" value={name} onChangeText={setName} placeholder="e.g. Northlight Studio" autoCapitalize="words" error={errors.name} returnKeyType="next" />
      <TextField label="Your name" optional value={owner} onChangeText={setOwner} placeholder="Shown when you sign emails" autoCapitalize="words" textContentType="name" />
      <SelectField label="What kind of work do you do?" value={type} placeholder="Choose (optional)" options={BUSINESS_TYPES.map((t) => ({ value: t, label: t }))} onChange={setType} />
      <SelectField label="Currency" value={currency} options={currencies} onChange={setCurrency} searchable hint="Default for new documents. Each document can use its own currency." />
      <SelectField label="Time zone" value={timezone} options={zones} onChange={setTimezone} searchable hint="Used for due dates, reminders and “today”." />
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <TextField label="Default tax %" optional value={tax} onChangeText={setTax} placeholder="0" keyboardType="decimal-pad" error={errors.tax} />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label="Payment terms" value={terms} onChangeText={setTerms} keyboardType="number-pad" hint="Days until due" error={errors.terms} />
        </View>
      </View>
      <Text variant="caption" color="textMuted">
        Opero doesn’t give tax advice. Check the rates and invoice rules that apply to you.
      </Text>
    </Screen>
  );
}
