import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { PageHeader, SectionTitle } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { SelectField } from '@/components/option-sheet';
import { Segmented } from '@/components/segmented';
import { LANGUAGE_NAMES } from '@/features/documents/pdf-labels';
import { DOCUMENT_LANGUAGES, type DocumentLanguage } from '@/features/documents/repo';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { ProLockedRow } from '@/components/pro-lock';
import { setSetting } from '@/features/settings/repo';
import { getCounterPrefixes, setCounterPrefix, updateWorkspace } from '@/features/workspace/repo';
import { useProFeature } from '@/features/billing/use-pro-feature';
import { useAction } from '@/hooks/use-action';
import { isAppError } from '@/lib/errors';
import { isHttpsUrl } from '@/lib/validation';
import { formatMoney, formatRateBp, parseRateInput } from '@/lib/money';
import { prefersWholeAmounts } from '@/features/documents/pdf-html';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

/** Defaults for new documents. Changing them never alters issued documents. */
export default function DocumentSettings() {
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const wholeAmounts = prefersWholeAmounts(settings.amountDecimals, ws.currency);
  const [terms, setTerms] = useState(String(ws.payment_terms_days));
  const [validity, setValidity] = useState(String(ws.quote_validity_days));
  const [tax, setTax] = useState(ws.default_tax_rate_bp ? formatRateBp(ws.default_tax_rate_bp).replace('%', '') : '');
  const [instructions, setInstructions] = useState(ws.payment_instructions ?? '');
  const [payLink, setPayLink] = useState(ws.payment_link ?? '');
  const linkPro = useProFeature('payment_link');
  const langPro = useProFeature('languages');
  const [footer, setFooter] = useState(ws.document_footer ?? '');
  const [prefixes, setPrefixes] = useState({ quote: 'Q-', invoice: 'INV-' });
  const [next, setNext] = useState({ quote: 1, invoice: 1 });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    getCounterPrefixes(db, ws.id).then((p) => {
      setPrefixes({ quote: p.quote?.prefix ?? 'Q-', invoice: p.invoice?.prefix ?? 'INV-' });
      setNext({ quote: p.quote?.next_number ?? 1, invoice: p.invoice?.next_number ?? 1 });
    });
  }, [db, ws.id]);

  const [save, saving] = useAction(async () => {
    const e: Record<string, string> = {};
    const t = Number(terms);
    const v = Number(validity);
    const taxBp = tax.trim() ? parseRateInput(tax) : 0;
    if (!Number.isInteger(t) || t < 0 || t > 365) e.terms = 'Enter 0–365 days';
    if (!Number.isInteger(v) || v < 0 || v > 365) e.validity = 'Enter 0–365 days';
    if (taxBp === null) e.tax = 'Enter a rate from 0 to 100';
    if (payLink.trim() && !isHttpsUrl(payLink.trim())) e.payLink = 'Enter a full link starting with https://';
    setErrors(e);
    if (Object.keys(e).length) return;
    try {
      await updateWorkspace(db, ws.id, { payment_terms_days: t, quote_validity_days: v, default_tax_rate_bp: taxBp ?? 0, payment_instructions: instructions, payment_link: payLink, document_footer: footer });
      await setCounterPrefix(db, ws.id, 'quote', prefixes.quote);
      await setCounterPrefix(db, ws.id, 'invoice', prefixes.invoice);
      router.back();
    } catch (err) {
      if (isAppError(err) && err.code === 'validation') return setErrors({ prefix: err.message });
      throw err;
    }
  });

  const pad = (n: number) => String(n).padStart(4, '0');
  return (
    <Screen footer={<Button title="Save" size="lg" fullWidth loading={saving} onPress={save} />}>
      <PageHeader title="Documents & numbering" subtitle="Defaults for new quotes and invoices. Issued documents never change." />
      <SectionTitle title="Terms" />
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}><TextField label="Invoice due in" value={terms} onChangeText={setTerms} keyboardType="number-pad" hint="Days after issue" error={errors.terms} /></View>
        <View style={{ flex: 1 }}><TextField label="Quote valid for" value={validity} onChangeText={setValidity} keyboardType="number-pad" hint="Days after issue" error={errors.validity} /></View>
      </View>
      <TextField label="Default tax rate %" optional value={tax} onChangeText={setTax} keyboardType="decimal-pad" error={errors.tax} hint="Applied to new line items. Opero never infers tax — check what applies to you." />
      <TextField label="Payment instructions" optional value={instructions} onChangeText={setInstructions} multiline hint="Added to new invoices (e.g. bank details)" />
      {!linkPro.allowed && !ws.payment_link ? <ProLockedRow feature="payment_link" /> : <TextField label="Payment link" optional value={payLink} onChangeText={setPayLink} keyboardType="url" autoCapitalize="none" autoCorrect={false} error={errors.payLink} placeholder="https://buy.stripe.com/…" hint="Your own Stripe, PayPal, Wise or bank payment page. Printed on new invoices with a QR code. Opero never handles the money." />}
      <TextField label="Document footer" optional value={footer} onChangeText={setFooter} multiline hint="e.g. registered company details" />
      <SectionTitle title="Numbering" />
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}><TextField label="Quote prefix" value={prefixes.quote} onChangeText={(v) => setPrefixes((p) => ({ ...p, quote: v }))} autoCapitalize="characters" hint={`Next: ${prefixes.quote}${pad(next.quote)}`} /></View>
        <View style={{ flex: 1 }}><TextField label="Invoice prefix" value={prefixes.invoice} onChangeText={(v) => setPrefixes((p) => ({ ...p, invoice: v }))} autoCapitalize="characters" error={errors.prefix} hint={`Next: ${prefixes.invoice}${pad(next.invoice)}`} /></View>
      </View>
      <Text variant="caption" color="textMuted">Numbers are assigned once, in order, when a document is issued. Voided numbers are never reused.</Text>
      <SectionTitle title="Language of new documents" />
      {langPro.allowed || settings.documentLanguage !== 'en' ? (
        <SelectField label="Document language" value={settings.documentLanguage as DocumentLanguage} options={DOCUMENT_LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l] }))} onChange={(v) => setSetting(db, 'documentLanguage', v)} hint="Printed labels only. You can change it on each draft." />
      ) : (
        <ProLockedRow feature="languages" />
      )}
      <SectionTitle title="PDF paper size" />
      <Segmented value={settings.paper} onChange={(v) => setSetting(db, 'paper', v)} options={[{ value: 'A4', label: 'A4' }, { value: 'Letter', label: 'US Letter' }]} />
      <SectionTitle title="Amounts on PDFs" />
      <Segmented
        value={wholeAmounts ? 'auto' : 'always'}
        onChange={(v) => setSetting(db, 'amountDecimals', v)}
        options={[{ value: 'auto', label: 'Whole amounts' }, { value: 'always', label: 'Always show decimals' }]}
      />
      <Text variant="caption" color="textMuted">
        {wholeAmounts
          ? `Prints ${formatMoney(58_889_700, ws.currency, ws.locale, 'symbol', { wholeUnits: true })} instead of ${formatMoney(58_889_700, ws.currency, ws.locale)}. If any amount has cents or paisa, the whole document keeps decimals.`
          : `Every amount shows decimals, e.g. ${formatMoney(58_889_700, ws.currency, ws.locale)}.`}
      </Text>
    </Screen>
  );
}
