import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/button';
import { HeaderAction, PageHeader, TextLink } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { checkLimit, getUsage } from '@/features/billing/plans';
import { contactImportAvailable, pickContact } from '@/features/customers/from-contact';
import { createCustomer, getCustomer, updateCustomer } from '@/features/customers/repo';
import { useAction } from '@/hooks/use-action';
import { isAppError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';

export default function EditCustomer() {
  const { id, returnTo } = useLocalSearchParams<{ id?: string; returnTo?: string }>();
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const [form, setForm] = useState({ name: '', company: '', email: '', phone: '', address: '', shipping_address: '', tax_id: '' });
  const [more, setMore] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(!id);

  useEffect(() => {
    if (!id) return;
    getCustomer(db, id).then((c) => {
      if (c) {
        setForm({ name: c.name, company: c.company ?? '', email: c.email ?? '', phone: c.phone ?? '', address: c.address ?? '', shipping_address: c.shipping_address ?? '', tax_id: c.tax_id ?? '' });
        if (c.shipping_address || c.tax_id) setMore(true);
      }
      setLoaded(true);
    });
  }, [db, id]);

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const [importing, setImporting] = useState(false);
  const [importContact] = useAction(async () => {
    setImporting(true);
    try {
      const picked = await pickContact();
      if (!picked) return;
      setForm((f) => ({ ...f, ...picked }));
      setErrors({});
      haptic('success');
    } finally {
      setImporting(false);
    }
  }, `Couldn't read that contact`);

  const [save, saving] = useAction(async () => {
    setErrors({});
    try {
      if (id) {
        await updateCustomer(db, ws.id, id, form);
        router.back();
      } else {
        const limit = checkLimit(settings.plan, await getUsage(db, ws.id, ws.timezone), 'add_customer');
        if (!limit.allowed) {
          router.push({ pathname: '/paywall', params: { reason: 'customer' } });
          return;
        }
        const c = await createCustomer(db, ws.id, form);
        if (returnTo === 'back') router.back();
        else router.replace(`/customers/${c.id}`);
      }
    } catch (e) {
      if (isAppError(e) && e.code === 'validation' && typeof e.details?.field === 'string') {
        setErrors({ [e.details.field]: e.message });
        return;
      }
      throw e;
    }
  });

  return (
    <Screen footer={<Button title={id ? 'Save changes' : 'Add customer'} size="lg" fullWidth loading={saving} disabled={!loaded} onPress={save} />}>
      <Stack.Screen options={{ headerLeft: () => <HeaderAction label="Cancel" onPress={() => router.back()} /> }} />
      <PageHeader title={id ? 'Edit customer' : 'New customer'} />
      {!id && contactImportAvailable ? (
        <Button title="Import from contacts" icon="people-outline" variant="secondary" fullWidth loading={importing} onPress={importContact} />
      ) : null}
      <TextField label="Name" value={form.name} onChangeText={set('name')} autoCapitalize="words" autoFocus={!id} error={errors.name} textContentType="name" />
      <TextField label="Company" optional value={form.company} onChangeText={set('company')} autoCapitalize="words" textContentType="organizationName" />
      <TextField label="Email" optional value={form.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} error={errors.email} textContentType="emailAddress" />
      <TextField label="Phone" optional value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" textContentType="telephoneNumber" />
      <TextField label="Billing address" optional value={form.address} onChangeText={set('address')} multiline textContentType="fullStreetAddress" />
      {more ? (
        <>
          <TextField label="Shipping address" optional value={form.shipping_address} onChangeText={set('shipping_address')} multiline hint="Printed as “Ship to” when it differs from the billing address" />
          <TextField label="Tax / VAT number" optional value={form.tax_id} onChangeText={set('tax_id')} autoCapitalize="characters" />
        </>
      ) : (
        <TextLink label="Show more fields" onPress={() => setMore(true)} />
      )}
      {id ? <Text variant="caption" color="textMuted">Issued quotes and invoices keep the details they were issued with.</Text> : null}
    </Screen>
  );
}
