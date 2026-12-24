import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { HeroCard, InfoNote, LedgerRow, PageHeader, SectionTitle } from '@/components/ledger';
import { FadeIn } from '@/components/motion';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Text } from '@/components/text';
import { limitsEnforced, PLAN_COMPARISON, PLANS } from '@/features/billing/plans';
import { purchasesSupported } from '@/features/billing/store';
import { useSettings } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

type Period = 'annual' | 'monthly';

/**
 * Free vs Pro, with the planned prices. No link to web checkout from the app (store payment
 * policies); in-app purchase goes through the paywall. Purchasing happens on the paywall, and only once a real
 * store product exists (purchasesSupported()); until then this screen says so instead of offering
 * a button that can't work.
 */
export default function Plans() {
  const settings = useSettings();
  const { colors } = useTheme();
  const [period, setPeriod] = useState<Period>('annual');
  const pro = PLANS.pro;
  const free = PLANS.free;

  return (
    <Screen
      footer={purchasesSupported() && settings.plan !== 'pro' ? <Button title="Upgrade to Pro" size="lg" fullWidth onPress={() => router.push('/paywall')} /> : undefined}
    >
      <PageHeader overline="Opero plans" title="Start free, grow into Pro" />
      <Segmented<Period>
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'annual', label: 'Yearly · save 33%' },
          { value: 'monthly', label: 'Monthly' },
        ]}
      />

      <FadeIn key={period} distance={6}>
        <HeroCard
          overline={settings.plan === 'pro' ? 'Opero Pro · your plan' : purchasesSupported() ? 'Opero Pro' : 'Opero Pro · list price'}
          title={period === 'annual' ? `${pro.price.annual} a year` : `${pro.price.monthly} a month`}
          meta={period === 'annual' ? `That's ${pro.price.annualPerMonth} a month, billed yearly` : 'Billed monthly · cancel anytime'}
        >
          <View style={styles.features}>
            {pro.features.map((f) => (
              <View key={f} style={styles.feature}>
                <Icon name="checkmark-circle" size={18} color="onHeroMuted" />
                <Text variant="callout" color="onHero" style={{ flex: 1 }}>{f}</Text>
              </View>
            ))}
          </View>
        </HeroCard>
      </FadeIn>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.cardHead}>
          <Text variant="heading" style={{ flex: 1 }}>Free</Text>
          {settings.plan === 'free' && purchasesSupported() ? <Text variant="caption" color="primary">Your plan</Text> : null}
          <Text variant="title" tabular>$0</Text>
        </View>
        {free.features.map((f) => (
          <View key={f} style={styles.feature}>
            <Icon name="checkmark" size={18} color="primary" />
            <Text variant="callout" style={{ flex: 1 }}>{f}</Text>
          </View>
        ))}
      </View>

      {purchasesSupported() ? (
        <Text variant="caption" color="textMuted">List prices in US dollars. Google Play shows the price in your currency before you pay, and you can cancel anytime in Google Play.</Text>
      ) : (
        settings.plan === 'pro' ? null : <InfoNote icon="sparkles-outline">Purchases aren’t available in this version of the app, so every Pro feature is unlocked here.</InfoNote>
      )}

      {/* Web sales are off (D-038): only people who already redeemed a code see it. */}
      {settings.webLicense ? (
        <LedgerRow
          icon="key-outline"
          tone="warning"
          title="Your Opero Pro code"
          meta={settings.plan === 'pro' ? 'Pro is on for this phone' : 'Pro is off — check the code'}
          onPress={() => router.push('/redeem')}
          divider={false}
        />
      ) : null}

      <View>
        <SectionTitle title="Compare plans" />
        <View style={[styles.row, { borderBottomColor: colors.border }]}>
          <Text variant="overline" color="textMuted" style={{ flex: 1 }}>Feature</Text>
          <Text variant="overline" color="textMuted" style={styles.col}>Free</Text>
          <Text variant="overline" color="textMuted" style={styles.col}>Pro</Text>
        </View>
        {PLAN_COMPARISON.map((r) => (
          <View key={r.label} style={[styles.row, { borderBottomColor: colors.border }]} accessible accessibilityLabel={`${r.label}: Free ${cellLabel(r.free)}, Pro ${cellLabel(r.pro)}`}>
            <Text variant="callout" style={{ flex: 1 }}>{r.label}</Text>
            <Cell value={r.free} />
            <Cell value={r.pro} strong />
          </View>
        ))}
        <Text variant="caption" color="textMuted" style={{ marginTop: space.sm }}>{`Your records and exports are never locked, on any plan.${limitsEnforced() ? '' : ' Limits don’t apply in this version of the app.'}`}</Text>
      </View>

    </Screen>
  );
}

function cellLabel(v: string | boolean) {
  return v === true ? 'included' : v === false ? 'not included' : v;
}

function Cell({ value, strong }: { value: string | boolean; strong?: boolean }) {
  if (value === true) return <View style={styles.col}><Icon name="checkmark-circle" size={20} color="primary" /></View>;
  if (value === false) return <Text variant="callout" color="textMuted" style={styles.col}>—</Text>;
  return <Text variant={strong ? 'subheading' : 'callout'} color={strong ? 'primary' : 'text'} style={styles.col}>{value}</Text>;
}

const styles = StyleSheet.create({
  features: { gap: space.sm, marginTop: space.md },
  feature: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  card: { borderWidth: 1, borderRadius: radius.xl, padding: space.xl, gap: space.sm },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  col: { width: 84, textAlign: 'center', alignItems: 'center' },
});
