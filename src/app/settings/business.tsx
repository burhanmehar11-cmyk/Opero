import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { PageHeader, SectionTitle } from '@/components/ledger';
import { SelectField } from '@/components/option-sheet';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { BUSINESS_TYPES, updateWorkspace } from '@/features/workspace/repo';
import { useAction } from '@/hooks/use-action';
import { isAppError } from '@/lib/errors';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

/** Who appears on your documents. Issued documents keep the details they were issued with. */
export default function BusinessProfile() {
  const db = useDb();
  const ws = useWorkspace();
  const { colors } = useTheme();
  const [f, setF] = useState({
    name: ws.name, owner_name: ws.owner_name ?? '', business_type: ws.business_type, email: ws.email ?? '', phone: ws.phone ?? '',
    address: ws.address ?? '', tax_id: ws.tax_id ?? '', logo_uri: ws.logo_uri,
    website: ws.website ?? '', tax_label: ws.tax_label ?? '', license_number: ws.license_number ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  const [pickLogo] = useAction(async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.8 });
    if (r.canceled || !r.assets[0]) return;
    const dir = new Directory(Paths.document, 'branding');
    if (!dir.exists) dir.create();
    const ext = r.assets[0].uri.toLowerCase().endsWith('.png') ? 'png' : 'jpg';
    const dest = new File(dir, `logo-${Date.now()}.${ext}`);
    new File(r.assets[0].uri).copy(dest);
    set('logo_uri')(dest.uri);
  });

  const [save, saving] = useAction(async () => {
    setErrors({});
    try {
      await updateWorkspace(db, ws.id, f);
      router.back();
    } catch (e) {
      if (isAppError(e) && e.code === 'validation') return setErrors({ [typeof e.details?.field === 'string' ? e.details.field : 'name']: e.message });
      throw e;
    }
  });

  return (
    <Screen footer={<Button title="Save" size="lg" fullWidth loading={saving} onPress={save} />}>
      <PageHeader title="Business profile" subtitle="Shown on quotes, invoices and email drafts. Documents you've already issued keep their original details." />
      <TextField label="Business name" value={f.name} onChangeText={set('name')} error={errors.name} />
      <TextField label="Your name" optional value={f.owner_name} onChangeText={set('owner_name')} hint="Used to sign email drafts" />
      <SelectField label="Business type" value={f.business_type} placeholder="Choose" options={BUSINESS_TYPES.map((t) => ({ value: t, label: t }))} onChange={set('business_type')} />
      <View style={{ gap: space.sm }}>
        <SectionTitle title="Logo" />
        <View style={styles.logoRow}>
          {f.logo_uri ? <Image source={{ uri: f.logo_uri }} style={[styles.logo, { borderColor: colors.border }]} resizeMode="contain" accessibilityLabel="Business logo" /> : <View style={[styles.logo, { borderColor: colors.border, backgroundColor: colors.surfaceSunken }]} />}
          <View style={{ flex: 1, gap: space.xs }}>
            <Text variant="callout" color="textMuted">Optional. Shown proportionally at the top of your PDFs.</Text>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button title={f.logo_uri ? 'Change' : 'Choose image'} size="sm" variant="secondary" onPress={pickLogo} />
              {f.logo_uri ? <Button title="Remove" size="sm" variant="link" onPress={() => set('logo_uri')(null)} /> : null}
            </View>
          </View>
        </View>
      </View>
      <SectionTitle title="On your documents" />
      <TextField label="Email" optional value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" error={errors.email} />
      <TextField label="Phone" optional value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      <TextField label="Address" optional value={f.address} onChangeText={set('address')} multiline />
      <TextField label="Website" optional value={f.website} onChangeText={set('website')} keyboardType="url" autoCapitalize="none" autoCorrect={false} />
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}><TextField label="Tax number name" optional value={f.tax_label} onChangeText={set('tax_label')} placeholder="VAT, GSTIN, NTN…" /></View>
        <View style={{ flex: 1.4 }}><TextField label="Tax number" optional value={f.tax_id} onChangeText={set('tax_id')} autoCapitalize="characters" /></View>
      </View>
      <TextField label="Licence or registration" optional value={f.license_number} onChangeText={set('license_number')} hint="Printed as written, e.g. “Company reg. 0123456”" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  logoRow: { flexDirection: 'row', gap: space.lg, alignItems: 'center' },
  logo: { width: 72, height: 72, borderRadius: radius.md, borderWidth: 1 },
});
