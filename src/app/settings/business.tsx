import { File, Directory, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { SelectField } from '@/components/option-sheet';
import { Group } from '@/components/section';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { BUSINESS_TYPES, getCounterPrefixes, setCounterPrefix, updateWorkspace } from '@/features/workspace/repo';
import { useAction } from '@/hooks/use-action';
import { isAppError } from '@/lib/errors';
import { currencyOptions, timeZoneOptions } from '@/lib/locale';
import { formatRateBp, parseRateInput } from '@/lib/money';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

export default function BusinessProfile() {
  const db = useDb();
  const ws = useWorkspace();
  const { colors } = useTheme();
  const [f, setF] = useState({
    name: ws.name, owner_name: ws.owner_name ?? '', business_type: ws.business_type, email: ws.email ?? '', phone: ws.phone ?? '',
    address: ws.address ?? '', tax_id: ws.tax_id ?? '', currency: ws.currency, timezone: ws.timezone,
    tax: ws.default_tax_rate_bp ? formatRateBp(ws.default_tax_rate_bp).replace('%', '') : '', terms: String(ws.payment_terms_days),
    validity: String(ws.quote_validity_days), payment_instructions: ws.payment_instructions ?? '', document_footer: ws.document_footer ?? '',
    logo_uri: ws.logo_uri,
  });
  const [prefixes, setPrefixes] = useState({ quote: 'Q-', invoice: 'INV-' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const currencies = useMemo(() => currencyOptions(f.currency), [f.currency]);
  const zones = useMemo(() => timeZoneOptions().map((z) => ({ value: z, label: z.replace(/_/g, ' ') })), []);

  useEffect(() => {
    getCounterPrefixes(db, ws.id).then((p) => setPrefixes({ quote: p.quote?.prefix ?? 'Q-', invoice: p.invoice?.prefix ?? 'INV-' }));
  }, [db, ws.id]);

  const [pickLogo] = useAction(async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.8 });
    if (r.canceled || !r.assets[0]) return;
    // Copy into app storage so the logo survives the picker cache being cleared.
    const dir = new Directory(Paths.document, 'branding');
    if (!dir.exists) dir.create();
    const ext = r.assets[0].uri.toLowerCase().endsWith('.png') ? 'png' : 'jpg';
    const dest = new File(dir, `logo-${Date.now()}.${ext}`);
    new File(r.assets[0].uri).copy(dest);
    set('logo_uri')(dest.uri);
  });

  const [save, saving] = useAction(async () => {
    const next: Record<string, string> = {};
    const taxBp = f.tax.trim() ? parseRateInput(f.tax) : 0;
    if (taxBp === null) next.tax = '0–100';
    const terms = Number(f.terms);
    const validity = Number(f.validity);
    if (!Number.isInteger(terms) || terms < 0 || terms > 365) next.terms = '0–365';
    if (!Number.isInteger(validity) || validity < 0 || validity > 365) next.validity = '0–365';
    setErrors(next);
    if (Object.keys(next).length) return;
    try {
      await updateWorkspace(db, ws.id, {
        name: f.name, owner_name: f.owner_name, business_type: f.business_type, email: f.email, phone: f.phone, address: f.address,
        tax_id: f.tax_id, currency: f.currency, timezone: f.timezone, default_tax_rate_bp: taxBp ?? 0, payment_terms_days: terms,
        quote_validity_days: validity, payment_instructions: f.payment_instructions, document_footer: f.document_footer, logo_uri: f.logo_uri,
      });
      await setCounterPrefix(db, ws.id, 'quote', prefixes.quote);
      await setCounterPrefix(db, ws.id, 'invoice', prefixes.invoice);
      router.back();
    } catch (e) {
      if (isAppError(e) && e.code === 'validation') {
        setErrors({ [typeof e.details?.field === 'string' ? e.details.field : 'prefix']: e.message });
        return;
      }
      throw e;
    }
  });

  return (
    <Screen footer={<Button title="Save" size="lg" fullWidth loading={saving} onPress={save} />}>
      <Text variant="callout" color="textMuted">Changes apply to new and draft documents. Issued documents keep the details they were issued with.</Text>
      <Group title="Identity">
        <View style={styles.pad}>
          <TextField label="Business name" value={f.name} onChangeText={set('name')} error={errors.name} />
          <TextField label="Your name" optional value={f.owner_name} onChangeText={set('owner_name')} />
          <SelectField label="Business type" value={f.business_type} placeholder="Choose" options={BUSINESS_TYPES.map((t) => ({ value: t, label: t }))} onChange={set('business_type')} />
          <View style={styles.logoRow}>
            {f.logo_uri ? <Image source={{ uri: f.logo_uri }} style={[styles.logo, { borderColor: colors.border }]} accessibilityLabel="Business logo" /> : <View style={[styles.logo, { borderColor: colors.border, backgroundColor: colors.surfaceSunken }]} />}
            <View style={{ flex: 1, gap: space.xs }}>
              <Text variant="subheading">Logo</Text>
              <Text variant="caption" color="textMuted">Optional — shown on PDFs.</Text>
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button title={f.logo_uri ? 'Change' : 'Choose'} size="sm" variant="secondary" onPress={pickLogo} />
                {f.logo_uri ? <Button title="Remove" size="sm" variant="ghost" onPress={() => set('logo_uri')(null)} /> : null}
              </View>
            </View>
          </View>
        </View>
      </Group>
      <Group title="Contact details (on documents)">
        <View style={styles.pad}>
          <TextField label="Email" optional value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" error={errors.email} />
          <TextField label="Phone" optional value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
          <TextField label="Address" optional value={f.address} onChangeText={set('address')} multiline />
          <TextField label="Tax / VAT number" optional value={f.tax_id} onChangeText={set('tax_id')} autoCapitalize="characters" />
        </View>
      </Group>
      <Group title="Defaults">
        <View style={styles.pad}>
          <SelectField label="Currency" value={f.currency} options={currencies} onChange={set('currency')} searchable />
          <SelectField label="Time zone" value={f.timezone} options={zones} onChange={set('timezone')} searchable />
          <View style={styles.row}>
            <View style={styles.flex}><TextField label="Tax %" optional value={f.tax} onChangeText={set('tax')} keyboardType="decimal-pad" error={errors.tax} /></View>
            <View style={styles.flex}><TextField label="Payment terms" value={f.terms} onChangeText={set('terms')} keyboardType="number-pad" hint="Days" error={errors.terms} /></View>
            <View style={styles.flex}><TextField label="Quote valid" value={f.validity} onChangeText={set('validity')} keyboardType="number-pad" hint="Days" error={errors.validity} /></View>
          </View>
          <View style={styles.row}>
            <View style={styles.flex}><TextField label="Quote prefix" value={prefixes.quote} onChangeText={(v) => setPrefixes((p) => ({ ...p, quote: v }))} autoCapitalize="characters" /></View>
            <View style={styles.flex}><TextField label="Invoice prefix" value={prefixes.invoice} onChangeText={(v) => setPrefixes((p) => ({ ...p, invoice: v }))} autoCapitalize="characters" error={errors.prefix} /></View>
          </View>
          <TextField label="Payment instructions" optional value={f.payment_instructions} onChangeText={set('payment_instructions')} multiline hint="Added to new invoices" />
          <TextField label="Document footer" optional value={f.document_footer} onChangeText={set('document_footer')} multiline hint="e.g. registered company details" />
        </View>
      </Group>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: space.md, gap: space.lg },
  row: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  logoRow: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  logo: { width: 72, height: 72, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
});
