import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { InfoNote, PageHeader, RadioOption, TextLink } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Banner } from '@/components/states';
import { Text } from '@/components/text';
import { getUsage, PLANS, PRO_FEATURES, type ProFeature } from '@/features/billing/plans';
import { getOfferings, purchase, restorePurchases, STORE_NAME, type OfferingsResult, type PlanPeriod } from '@/features/billing/store';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { formatLocalDate } from '@/lib/dates';
import { useDb } from '@/providers/database-provider';
import { useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { gutter, space } from '@/theme/tokens';

/**
 * Contextual paywall. The user's draft is already saved; "Keep draft" always returns to it.
 * Purchase is enabled only with a real store product and price.
 */
export default function Paywall() {
  const { reason, feature } = useLocalSearchParams<{ documentId?: string; reason?: 'issue' | 'customer'; feature?: ProFeature }>();
  const featureInfo = feature && feature in PRO_FEATURES ? PRO_FEATURES[feature] : null;
  const db = useDb();
  const ws = useWorkspace();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [period, setPeriod] = useState<PlanPeriod>('monthly');
  const [offers, setOffers] = useState<OfferingsResult | null>(null);
  const usage = useLiveQuery(() => getUsage(db, ws.id, ws.timezone), ['documents', 'customers'], [db, ws.id, ws.timezone]);

  const load = () => {
    setOffers(null);
    getOfferings().then(setOffers);
  };
  useEffect(() => {
    getOfferings().then(setOffers);
  }, []);

  const [restore, restoring] = useAction(async () => {
    const r = await restorePurchases(db);
    Alert.alert('Restore purchases', r.status === 'restored' ? 'Opero Pro is active again.' : r.status === 'nothing_found' ? `No Opero Pro purchase was found for this ${STORE_NAME} account.` : r.reason);
  });

  const offer = offers?.status === 'available' ? offers.offers.find((o) => o.period === period) : null;
  const [buy, buying] = useAction(async () => {
    if (!offer) return;
    const r = await purchase(db, offer);
    if (r.status === 'purchased') {
      Alert.alert('Welcome to Opero Pro', 'Pro is on for this phone. Manage or cancel any time in Google Play subscriptions.');
      router.back();
    } else if (r.status === 'pending') {
      Alert.alert('Payment pending', `${STORE_NAME} is still processing your payment. Pro turns on as soon as it completes.`);
    } else if (r.status === 'failed') {
      Alert.alert('Purchase didn’t go through', r.reason);
    }
  });

  const u = usage.data;
  const month = formatLocalDate(`${u?.period ?? '2026-01'}-01`, ws.locale, { month: 'long' });
  const resets = u ? formatLocalDate(u.resetsOn, ws.locale, { day: 'numeric', month: 'long' }) : '';
  const limits = PLANS.free.limits;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      <View style={styles.bar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={12} style={styles.barBtn}>
          <Text variant="bodyStrong" color="textMuted">Close</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Restore purchases" onPress={restore} disabled={restoring} hitSlop={12} style={[styles.barBtn, { alignItems: 'flex-end' }]}>
          <Text variant="bodyStrong" color="primary">Restore purchases</Text>
        </Pressable>
      </View>
      <Screen
        bottomInset={false}
        footer={
          <>
            <Button
              title={offer ? `Subscribe for ${offer.price}/${offer.unit}` : 'Subscribe'}
              size="lg"
              fullWidth
              disabled={!offer || buying}
              loading={buying}
              accessibilityHint={offer ? undefined : 'Unavailable: plans could not be loaded from the store'}
              onPress={buy}
            />
            <Button title={reason === 'issue' ? 'Keep draft' : 'Not now'} variant="link" fullWidth onPress={() => router.back()} />
          </>
        }
      >
        <PageHeader overline="Opero Pro" title={featureInfo ? featureInfo.title : reason === 'customer' ? 'Add more customers' : reason === 'issue' ? 'Issue more documents' : 'Upgrade to Opero Pro'} />
        {featureInfo ? <InfoNote>{featureInfo.message}</InfoNote> : u ? (
          reason === 'issue' ? (
            <InfoNote>{`${u.issuedThisMonth} of ${limits.issuedDocumentsPerMonth} documents issued in ${month}. Your draft is saved. Your limit resets ${resets}.`}</InfoNote>
          ) : reason === 'customer' ? (
            <InfoNote>{`${u.activeCustomers} of ${limits.activeCustomers} active customers. Archive a customer or upgrade — existing customers are always kept.`}</InfoNote>
          ) : (
            <InfoNote>{`This month: ${u.issuedThisMonth} documents issued · ${u.activeCustomers} active customers.`}</InfoNote>
          )
        ) : null}
        <View style={{ gap: space.xs }}>
          {PLANS.pro.features.map((f) => <Benefit key={f} text={f} />)}
          <Text variant="caption" color="textMuted">Free keeps unlimited drafts, tasks, notes, search, payments and export.</Text>
          <TextLink label="Compare Free and Pro" onPress={() => router.push('/plans')} />
        </View>
        <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
          <RadioOption label="Monthly" detail={offers?.status === 'available' ? `${offers.offers.find((o) => o.period === 'monthly')?.price ?? ''} / month` : undefined} selected={period === 'monthly'} onPress={() => setPeriod('monthly')} />
          <RadioOption label="Annual" detail={offers?.status === 'available' ? `${offers.offers.find((o) => o.period === 'annual')?.price ?? ''} / year` : undefined} selected={period === 'annual'} onPress={() => setPeriod('annual')} />
        </View>
        {offers?.status === 'unavailable' ? (
          <Banner tone="info" icon="cloud-offline-outline" title="Plans unavailable" message={offers.reason} action="Retry" onAction={load} />
        ) : offers === null ? (
          <Text variant="callout" color="textMuted">Loading plans…</Text>
        ) : (
          <Text variant="callout" color="textMuted">Renews automatically each {period === 'monthly' ? 'month' : 'year'} until cancelled. Manage or cancel in {STORE_NAME} subscriptions.</Text>
        )}
        <View style={styles.legal}>
          <Pressable accessibilityRole="link" onPress={() => router.push('/settings/legal')} hitSlop={8}><Text variant="subheading" color="primary">Terms of Use</Text></Pressable>
          <Text variant="subheading" color="textMuted">·</Text>
          <Pressable accessibilityRole="link" onPress={() => router.push('/settings/privacy')} hitSlop={8}><Text variant="subheading" color="primary">Privacy Policy</Text></Pressable>
        </View>
      </Screen>
    </View>
  );
}

function Benefit({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Icon name="checkmark" size={18} color="primary" />
      <Text variant="bodyStrong">{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: gutter, paddingVertical: space.xs },
  barBtn: { minHeight: 44, justifyContent: 'center', minWidth: 80 },
  legal: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
});
