import { View } from 'react-native';

import { PRO_FEATURES, type ProFeature } from '@/features/billing/plans';
import { useProFeature } from '@/features/billing/use-pro-feature';

import { Button } from './button';
import { LedgerRow, PageHeader } from './ledger';
import { Screen } from './screen';
import { Text } from './text';

/** Full screen shown instead of a Pro screen on the Free plan (only when limits are enforced). */
export function ProLockedScreen({ feature }: { feature: ProFeature }) {
  const { upgrade } = useProFeature(feature);
  const f = PRO_FEATURES[feature];
  return (
    <Screen footer={<Button title="See Opero Pro" size="lg" fullWidth onPress={upgrade} />}>
      <PageHeader overline="Opero Pro" title={f.title} />
      <Text variant="body" color="textMuted">{f.message}</Text>
      <Text variant="caption" color="textMuted">Everything you’ve already recorded stays yours on any plan, and Backup & export is always free.</Text>
    </Screen>
  );
}

/** Inline row in place of a Pro control (for example the deposit picker on a draft). */
export function ProLockedRow({ feature }: { feature: ProFeature }) {
  const { upgrade } = useProFeature(feature);
  const f = PRO_FEATURES[feature];
  return (
    <View>
      <LedgerRow icon="lock-closed-outline" tone="warning" title={`${f.title} · Pro`} meta={f.message} onPress={upgrade} divider={false} />
    </View>
  );
}

/** Renders the screen when the feature is open, or the locked screen. */
export function ProGate({ feature, children }: { feature: ProFeature; children: React.ReactNode }) {
  const { allowed } = useProFeature(feature);
  return allowed ? <>{children}</> : <ProLockedScreen feature={feature} />;
}
