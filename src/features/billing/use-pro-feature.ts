import { router } from 'expo-router';
import { useCallback } from 'react';

import { useSettings } from '@/providers/workspace-provider';

import { canUseFeature, type ProFeature } from './plans';

/** Whether a Pro feature is open on this phone, and a way to show the paywall for it. */
export function useProFeature(feature: ProFeature) {
  const settings = useSettings();
  const allowed = canUseFeature(settings.plan, feature);
  const upgrade = useCallback(() => router.push({ pathname: '/paywall', params: { feature } }), [feature]);
  return { allowed, upgrade };
}
