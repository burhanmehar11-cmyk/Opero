import { router, Stack } from 'expo-router';
import { Alert, View } from 'react-native';

import { HeaderAction, HeroCard, LedgerRow, PageHeader, SectionTitle, SummaryRow, TextLink } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { getUsage, limitsEnforced, PLANS } from '@/features/billing/plans';
import { openManageSubscriptions, restorePurchases, STORE_NAME, purchasesSupported } from '@/features/billing/store';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { formatLocalDate } from '@/lib/dates';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

/** Plan, usage and store recovery — separate from business-data backup. */
export default function Billing() {
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const plan = PLANS[settings.plan];
  const usage = useLiveQuery(() => getUsage(db, ws.id, ws.timezone), ['customers', 'documents'], [db, ws.id, ws.timezone]);
  const [restore, restoring] = useAction(async () => {
    const r = await restorePurchases(db);
    Alert.alert('Restore purchases', r.status === 'restored' ? 'Opero Pro is active again.' : r.status === 'nothing_found' ? `No Opero Pro purchase was found for this ${STORE_NAME} account.` : r.reason);
  });
  const u = usage.data;
  const limit = (n: number | null) => (n === null ? 'Unlimited' : String(n));

  return (
    <Screen>
      <Stack.Screen options={{ headerRight: () => <HeaderAction label="Support" onPress={() => router.push('/settings/help')} /> }} />
      <PageHeader title={purchasesSupported() ? 'Billing' : 'Plan & usage'} />
      <HeroCard
        overline="Current plan"
        title={`Opero ${plan.name}`}
        meta={settings.plan === 'pro' ? (settings.webLicense ? 'Unlocked with your Opero Pro code' : STORE_NAME) : limitsEnforced() ? `${limit(PLANS.free.limits.activeCustomers)} active customers · ${limit(PLANS.free.limits.issuedDocumentsPerMonth)} issued documents a month` : 'Free · every feature unlocked in this version'}
      />

      {/* Store builds only: prices come from the store, on the paywall. */}
      {purchasesSupported() ? <View style={{ gap: space.sm }}>
        <SectionTitle title="Subscription" />
        {settings.plan === 'pro' ? (
          <>
            <SummaryRow label="Store" value={STORE_NAME} />
            <TextLink label="Manage subscription" onPress={openManageSubscriptions} />
          </>
        ) : (
          <>
            <Text variant="callout" color="textMuted">Opero Pro is {PLANS.pro.price.monthly}/month or {PLANS.pro.price.annual}/year (US list price). {STORE_NAME} shows your price before you pay.</Text>
            <TextLink label="Upgrade to Pro" onPress={() => router.push('/paywall')} />
            <TextLink label="Compare plans" onPress={() => router.push('/plans')} />
          </>
        )}
      </View> : null}

      <View style={{ gap: space.sm }}>
        <SectionTitle title="Workspace usage" />
        {u ? (
          <>
            <SummaryRow label="Active customers" value={purchasesSupported() ? `${u.activeCustomers} · ${limit(plan.limits.activeCustomers)}` : String(u.activeCustomers)} />
            <SummaryRow label="Issued this month" value={purchasesSupported() ? `${u.issuedThisMonth} · ${limit(plan.limits.issuedDocumentsPerMonth)}` : String(u.issuedThisMonth)} />
            <Text variant="caption" color="textMuted">
              Monthly count resets {formatLocalDate(u.resetsOn, ws.locale, { day: 'numeric', month: 'long' })} ({ws.timezone.replace(/_/g, ' ')}). Each document counts once, the first time it’s issued.
              {limitsEnforced() ? '' : ' Limits don’t apply in this version of the app.'}
            </Text>
          </>
        ) : null}
      </View>

      <View>
        {purchasesSupported() ? (
          <>
            <LedgerRow icon="refresh-outline" title={restoring ? 'Restoring…' : 'Restore purchases'} meta={`Recovers Pro access from your ${STORE_NAME} account`} onPress={restore} />
            <LedgerRow icon="open-outline" title="Manage subscription" meta={`Opens ${STORE_NAME} subscriptions`} onPress={openManageSubscriptions} />
          </>
        ) : null}
        {settings.webLicense ? <LedgerRow icon="key-outline" tone="warning" title="Your Opero Pro code" meta="Status, re-check or remove" onPress={() => router.push('/redeem')} /> : null}
        <LedgerRow icon="pricetags-outline" tone="info" title="Compare plans" meta="What Free and Pro include" onPress={() => router.push('/plans')} />
        <LedgerRow icon="cloud-download-outline" title="Back up business data" meta="Customers, documents and payments" onPress={() => router.push('/settings/data')} divider={false} />
      </View>
    </Screen>
  );
}
