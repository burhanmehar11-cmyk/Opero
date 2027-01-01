import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { InfoNote } from '@/components/ledger';
import { FadeIn, useReduceMotion } from '@/components/motion';
import { Banner } from '@/components/states';
import { Text } from '@/components/text';
import { PAYWALL_FAQ, PRO_SLIDES } from '@/features/billing/paywall-content';
import { getUsage, PLAN_COMPARISON, PLANS, PRO_FEATURES, type ProFeature } from '@/features/billing/plans';
import { getOfferings, purchase, restorePurchases, STORE_NAME, yearlySavingPercent, type OfferingsResult, type PlanPeriod } from '@/features/billing/store';
import { useAction } from '@/hooks/use-action';
import { useLiveQuery } from '@/hooks/use-live-query';
import { addDaysLocal, formatLocalDate } from '@/lib/dates';
import { useToday } from '@/hooks/use-today';
import { haptic } from '@/lib/haptics';
import { useDb } from '@/providers/database-provider';
import { useWorkspace, useWorkspaceState } from '@/providers/workspace-provider';
import { DOCUMENT_SECONDS } from '@/theme/document-colors';
import { brandColors } from '@/theme/palette';
import { useTheme } from '@/theme/theme-provider';
import { gutter, radius, space } from '@/theme/tokens';

/**
 * Upgrade screen (also shown once after setup when Pro limits apply). Always closable; the
 * user's draft is already saved. Prices come only from the store. No ratings or user counts.
 */
export default function PaywallRoute() {
  // Right after setup the new workspace can take a moment to load.
  const { workspace } = useWorkspaceState();
  return workspace ? <Paywall /> : <View style={{ flex: 1 }} />;
}

function Paywall() {
  const { reason, feature, from } = useLocalSearchParams<{ documentId?: string; reason?: 'issue' | 'customer'; feature?: ProFeature; from?: 'onboarding' }>();
  const featureInfo = feature && feature in PRO_FEATURES ? PRO_FEATURES[feature] : null;
  const db = useDb();
  const ws = useWorkspace();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [period, setPeriod] = useState<PlanPeriod>('annual');
  const todayLocal = useToday();
  const [offers, setOffers] = useState<OfferingsResult | null>(null);
  const usage = useLiveQuery(() => getUsage(db, ws.id, ws.timezone), ['documents', 'customers'], [db, ws.id, ws.timezone]);

  const leave = () => (from === 'onboarding' ? router.replace('/onboarding/templates') : router.back());
  const load = () => {
    setOffers(null);
    getOfferings().then(setOffers);
  };
  useEffect(() => {
    getOfferings().then(setOffers);
  }, []);

  const [restore] = useAction(async () => {
    const r = await restorePurchases(db);
    Alert.alert('Restore purchases', r.status === 'restored' ? 'Opero Pro is active again.' : r.status === 'nothing_found' ? `No Opero Pro purchase was found for this ${STORE_NAME} account.` : r.reason);
  });
  const menu = () =>
    Alert.alert('Opero Pro', undefined, [
      { text: 'Restore purchases', onPress: restore },
      { text: 'Help centre', onPress: () => router.push('/settings/help') },
      { text: 'Send feedback', onPress: () => Linking.openURL(`mailto:support@operopro.app?subject=${encodeURIComponent('Opero Pro feedback')}`) },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const available = offers?.status === 'available' ? offers.offers : [];
  const offer = available.find((o) => o.period === period) ?? null;
  const saving = yearlySavingPercent(available);
  const trial = offer?.trial ?? null;
  const trialEnds = trial ? formatLocalDate(addDaysLocal(todayLocal, trial.days), ws.locale, { day: 'numeric', month: 'long' }) : null;
  const [buy, buying] = useAction(async () => {
    if (!offer) return;
    const r = await purchase(db, offer, { withTrial: !!trial });
    if (r.status === 'purchased') {
      haptic('success');
      Alert.alert(
        'Welcome to Opero Pro',
        trial
          ? `Your ${trial.days}-day free trial has started. ${STORE_NAME} charges ${offer.price} a ${offer.unit} when it ends unless you cancel before then in ${STORE_NAME} subscriptions.`
          : `Pro is on for this phone. Manage or cancel any time in ${STORE_NAME} subscriptions.`,
      );
      leave();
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
  const context = featureInfo ? featureInfo.message
    : u && reason === 'issue' ? `${u.issuedThisMonth} of ${limits.issuedDocumentsPerMonth} documents issued in ${month}. Your draft is saved. Your limit resets ${resets}.`
    : u && reason === 'customer' ? `${u.activeCustomers} of ${limits.activeCustomers} active customers. Archive a customer or upgrade — existing customers are always kept.`
    : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <LinearGradient colors={[colors.primarySoft, colors.background]} style={[StyleSheet.absoluteFill, { height: 360 }]} />
      <View style={[styles.bar, { paddingTop: insets.top + space.xs }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={from === 'onboarding' ? 'Skip' : reason === 'issue' ? 'Keep draft' : 'Close'} onPress={leave} hitSlop={12} style={[styles.round, { backgroundColor: colors.surface }]}>
          <Icon name="close" size={20} color="textMuted" />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="More: restore purchases, help, feedback" onPress={menu} hitSlop={12} style={[styles.round, { backgroundColor: colors.surface }]}>
          <Icon name="ellipsis-horizontal" size={20} color="textMuted" />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: space.xl, gap: space.lg }}>
        <FadeIn style={styles.center}>
          <View style={styles.titleRow}>
            <Text variant="title">Upgrade to</Text>
            <View style={styles.proPill}><Text variant="subheading" style={{ color: brandColors.navy }}>PRO</Text></View>
          </View>
          <Text variant="title" align="center">{featureInfo ? featureInfo.title : reason === 'customer' ? 'Add more customers' : reason === 'issue' ? 'Issue more documents' : 'Look pro. Get paid faster.'}</Text>
        </FadeIn>
        {context ? <InfoNote>{context}</InfoNote> : null}
        <Slides />
        <View style={{ gap: space.sm }} accessibilityRole="radiogroup" accessibilityLabel="Plans">
          {(['monthly', 'annual'] as const).map((p) => {
            const o = available.find((x) => x.period === p);
            const on = period === p;
            return (
              <Pressable
                key={p}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${p === 'annual' ? 'Yearly' : 'Monthly'}${o?.trial ? `, ${o.trial.days} days free, then` : ''}${o ? `, ${o.price} a ${o.unit}` : ''}${p === 'annual' && saving ? `, save ${saving}%` : ''}`}
                onPress={() => { haptic('selection'); setPeriod(p); }}
                style={({ pressed }) => [styles.plan, { backgroundColor: colors.surface, borderColor: on ? colors.accent : colors.border, borderWidth: on ? 2 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
              >
                {p === 'annual' ? <View style={[styles.badge, { backgroundColor: colors.accent }]}><Text variant="caption" color="onAccent">{saving ? `Best value · save ${saving}%` : 'Best value'}</Text></View> : null}
                <View style={[styles.radio, { borderColor: on ? colors.accent : colors.border }]}>{on ? <View style={[styles.dot, { backgroundColor: colors.accent }]} /> : null}</View>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">{p === 'annual' ? '12 months' : '1 month'}</Text>
                  <Text variant="caption" color={o?.trial ? 'success' : 'textMuted'}>{o?.trial ? `${o.trial.days} days free, then billed ${p === 'annual' ? 'yearly' : 'monthly'}` : p === 'annual' ? 'Billed yearly' : 'Billed monthly'}</Text>
                </View>
                <Text variant="heading" color={p === 'annual' ? 'accent' : 'text'}>{o ? `${o.price}` : '—'}</Text>
                <Text variant="caption" color="textMuted">{o ? ` /${o.unit}` : ''}</Text>
              </Pressable>
            );
          })}
        </View>
        {offers?.status === 'unavailable' ? <Banner tone="info" icon="cloud-offline-outline" title="Plans unavailable" message={offers.reason} action="Retry" onAction={load} /> : offers === null ? <Text variant="callout" color="textMuted">Loading prices from {STORE_NAME}…</Text> : null}

        <View style={[styles.table, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.tRow}>
            <Text variant="subheading" style={{ flex: 1 }}>Features</Text>
            <Text variant="subheading" color="textMuted" style={styles.tCell}>Free</Text>
            <View style={[styles.tCell, styles.tPro, { backgroundColor: colors.primarySoft }]}><Text variant="subheading" color="primary">PRO</Text></View>
          </View>
          {PLAN_COMPARISON.map((r) => (
            <View key={r.label} style={[styles.tRow, { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
              <Text variant="callout" style={{ flex: 1 }}>{r.label}</Text>
              <Cell v={r.free} />
              <View style={[styles.tCell, styles.tPro, { backgroundColor: colors.primarySoft }]}><Cell v={r.pro} pro /></View>
            </View>
          ))}
        </View>

        <View style={{ gap: space.xs }}>
          <Text variant="heading">Questions</Text>
          {PAYWALL_FAQ.map((f) => <Faq key={f.q} q={f.q} a={f.a} />)}
        </View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + space.sm, borderTopColor: colors.border, backgroundColor: colors.background }]}>
        {trial ? (
          <Text variant="caption" color="textMuted" align="center">
            Free for {trial.days} days, then {offer!.price} a {offer!.unit}. Cancel in {STORE_NAME} before {trialEnds} and you won’t be charged.
          </Text>
        ) : null}
        <Button
          title={trial ? `Start ${trial.days}-day free trial` : offer ? 'Continue' : 'Subscribe'}
          trailingIcon="arrow-forward"
          size="lg"
          fullWidth
          disabled={!offer || buying}
          loading={buying}
          accessibilityHint={trial ? `Free for ${trial.days} days, then ${offer!.price} a ${offer!.unit}, renews until cancelled` : offer ? `${offer.price} a ${offer.unit}, renews until cancelled` : 'Unavailable: plans could not be loaded from the store'}
          onPress={buy}
        />
        <View style={styles.legal}>
          <Icon name="time-outline" size={14} color="primary" />
          <Text variant="caption" color="primary">Cancel any time in {STORE_NAME}</Text>
          <Text variant="caption" color="textMuted">·</Text>
          <Pressable accessibilityRole="link" onPress={() => router.push('/settings/legal')} hitSlop={8}><Text variant="caption" color="textMuted">Terms</Text></Pressable>
          <Text variant="caption" color="textMuted">·</Text>
          <Pressable accessibilityRole="link" onPress={() => router.push('/settings/privacy')} hitSlop={8}><Text variant="caption" color="textMuted">Privacy</Text></Pressable>
        </View>
      </View>
    </View>
  );
}

function Slides() {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const w = width - gutter * 2;
  const ref = useRef<{ scrollTo(o: { x: number; animated?: boolean }): void } | null>(null);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => {
      setI((cur) => {
        const next = (cur + 1) % PRO_SLIDES.length;
        ref.current?.scrollTo({ x: next * w, animated: true });
        return next;
      });
    }, 3200);
    return () => clearInterval(t);
  }, [reduce, w]);
  return (
    <View>
      <ScrollView
        ref={(r) => {
          ref.current = r;
        }}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / w))}
        accessibilityLabel="What Pro includes"
      >
        {PRO_SLIDES.map((s) => (
          <View key={s.title} style={{ width: w }}>
            <LinearGradient colors={[brandColors.cobalt, brandColors.cobaltDeep]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.slide}>
              <View style={styles.slideIcon}><Icon name={s.icon} size={34} rawColor={brandColors.paper} /></View>
              <Text variant="heading" align="center" style={{ color: brandColors.paper }}>{s.title}</Text>
              <Text variant="callout" style={{ color: brandColors.sky }} align="center">{s.body}</Text>
            </LinearGradient>
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {PRO_SLIDES.map((s, k) => <View key={s.title} style={[styles.pageDot, { backgroundColor: k === i ? colors.primary : colors.border, width: k === i ? 18 : 6 }]} />)}
      </View>
    </View>
  );
}

function Cell({ v, pro }: { v: string | boolean; pro?: boolean }) {
  if (typeof v === 'string') return <Text variant="caption" color={pro ? 'primary' : 'textMuted'} align="center" style={pro ? undefined : styles.tCell}>{v}</Text>;
  const icon = <Icon name={v ? 'checkmark-circle' : 'close-circle'} size={18} color={v ? (pro ? 'primary' : 'success') : 'danger'} />;
  return pro ? icon : <View style={styles.tCell}>{icon}</View>;
}

function Faq({ q, a }: { q: string; a: string }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={[styles.faq, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.faqHead}>
        <Text variant="bodyStrong" style={{ flex: 1 }}>{q}</Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color="textMuted" />
      </View>
      {open ? <Text variant="callout" color="textMuted">{a}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: gutter, paddingBottom: space.xs },
  round: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', gap: space.xxs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  proPill: { backgroundColor: DOCUMENT_SECONDS.gold, borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: 2 },
  slide: { borderRadius: radius.xl, padding: space.xl, alignItems: 'center', gap: space.sm, minHeight: 190, justifyContent: 'center' },
  slideIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: space.sm },
  pageDot: { height: 6, borderRadius: 3 },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, minHeight: 72 },
  badge: { position: 'absolute', top: -11, right: space.lg, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  table: { borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  tRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.md, minHeight: 44 },
  tCell: { width: 76, alignItems: 'center', justifyContent: 'center', textAlign: 'center' },
  tPro: { alignSelf: 'stretch', paddingHorizontal: space.xs },
  faq: { borderRadius: radius.md, borderWidth: 1, padding: space.md, gap: space.xs },
  faqHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  footer: { paddingHorizontal: gutter, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth, gap: space.xs },
  legal: { flexDirection: 'row', gap: space.xs, alignItems: 'center', justifyContent: 'center' },
});
