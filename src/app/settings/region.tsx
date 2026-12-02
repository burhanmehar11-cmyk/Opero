import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import { Button } from '@/components/button';
import { InfoNote, PageHeader } from '@/components/ledger';
import { SelectField } from '@/components/option-sheet';
import { Screen } from '@/components/screen';
import { updateWorkspace } from '@/features/workspace/repo';
import { useAction } from '@/hooks/use-action';
import { formatLocalDate } from '@/lib/dates';
import { currencyOptions, timeZoneLabel, timeZoneOptions } from '@/lib/locale';
import { formatMoney } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';

const FORMATS = ['en-US', 'en-GB', 'en-CA', 'en-AU', 'en-IE', 'en-IN', 'en-NZ', 'en-ZA', 'en-SG', 'de-DE', 'fr-FR', 'es-ES', 'it-IT', 'nl-NL', 'pt-BR', 'ja-JP'];

export default function Region() {
  const db = useDb();
  const ws = useWorkspace();
  const [currency, setCurrency] = useState(ws.currency);
  const [timezone, setTimezone] = useState(ws.timezone);
  const [locale, setLocale] = useState(ws.locale);
  const currencies = useMemo(() => currencyOptions(currency), [currency]);
  const zones = useMemo(() => timeZoneOptions().map((z) => ({ value: z, label: timeZoneLabel(z) })), []);
  const formats = [...new Set([ws.locale, ...FORMATS])].map((l) => {
    let sample = l;
    try {
      sample = `${formatMoney(123456, currency, l)} · ${formatLocalDate('2026-12-04', l)}`;
    } catch {
      // fall back to the code
    }
    return { value: l, label: sample, description: l };
  });
  const [save, saving] = useAction(async () => {
    await updateWorkspace(db, ws.id, { currency, timezone, locale });
    router.back();
  });
  return (
    <Screen footer={<Button title="Save" size="lg" fullWidth loading={saving} onPress={save} />}>
      <PageHeader title="Currency & time zone" />
      <SelectField label="Default currency" value={currency} options={currencies} onChange={setCurrency} searchable hint="For new documents. Existing documents keep their own currency, and totals are never mixed." />
      <SelectField label="Business time zone" value={timezone} options={zones} onChange={setTimezone} searchable hint="Defines “today”, due dates, reminders and the monthly usage period from now on." />
      <SelectField label="Number & date format" value={locale} options={formats} onChange={setLocale} />
      <InfoNote icon="information-circle-outline">Reminders already scheduled keep their exact moment. Time zone changes apply to new dates and future usage periods.</InfoNote>
    </Screen>
  );
}
