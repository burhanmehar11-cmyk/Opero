import { View } from 'react-native';

import { Card } from '@/components/card';
import { Group } from '@/components/section';
import { ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { Banner } from '@/components/states';
import { Text } from '@/components/text';
import { ENFORCE_LIMITS, getUsage, PLANS, PURCHASES_AVAILABLE } from '@/features/billing/plans';
import { useLiveQuery } from '@/hooks/use-live-query';
import { useDb } from '@/providers/database-provider';
import { useSettings, useWorkspace } from '@/providers/workspace-provider';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

function Meter({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const { colors } = useTheme();
  const pct = limit ? Math.min(1, used / limit) : 0;
  return (
    <View style={{ gap: space.xs }} accessible accessibilityLabel={`${label}: ${used}${limit ? ` of ${limit}` : ''}`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="callout">{label}</Text>
        <Text variant="callout" color="textMuted" tabular>{used}{limit ? ` / ${limit}` : ''}</Text>
      </View>
      {limit ? (
        <View style={{ height: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceSunken, overflow: 'hidden' }}>
          <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: pct >= 1 ? colors.warning : colors.primary }} />
        </View>
      ) : null}
    </View>
  );
}

export default function Plan() {
  const db = useDb();
  const ws = useWorkspace();
  const settings = useSettings();
  const plan = PLANS[settings.plan];
  const usage = useLiveQuery(() => getUsage(db, ws.id, ws.timezone), ['customers', 'documents'], [db, ws.id, ws.timezone]);

  return (
    <Screen>
      <Card style={{ gap: space.md }}>
        <Text variant="overline" color="textMuted">Current plan</Text>
        <Text variant="title">{plan.name}</Text>
        {usage.data ? (
          <>
            <Meter label="Active customers" used={usage.data.activeCustomers} limit={plan.limits.activeCustomers} />
            <Meter label="Documents issued this month" used={usage.data.issuedThisMonth} limit={plan.limits.issuedDocumentsPerMonth} />
          </>
        ) : null}
        {!ENFORCE_LIMITS ? <Text variant="caption" color="textMuted">Limits are not enforced in this early version — everything is unlocked while Opero is in beta.</Text> : null}
      </Card>

      <Group title={`Opero Pro · ${PLANS.pro.price.monthly}/month or ${PLANS.pro.price.annual}/year`}>
        {PLANS.pro.features.map((f) => <ListRow key={f} icon="checkmark-circle-outline" title={f} />)}
      </Group>
      {!PURCHASES_AVAILABLE ? (
        <Banner tone="info" icon="time-outline" title="Pro isn't on sale yet" message="Subscriptions will be offered through the App Store and Google Play. Prices shown are planned and may change. Restore purchases and subscription management will appear here once available." />
      ) : null}
      <Text variant="caption" color="textMuted">On every plan you keep full access to your existing records and can export them at any time.</Text>
    </Screen>
  );
}
