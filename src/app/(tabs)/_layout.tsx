import { Redirect, useFocusEffect, usePathname } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { useCallback, useEffect, useRef } from 'react';
import { AppState, BackHandler, Platform, ToastAndroid } from 'react-native';

import { TabBar } from '@/components/tab-bar';
import { syncStorePurchases } from '@/features/billing/store';
import { refreshLicense } from '@/features/billing/web-license';
import { useDb } from '@/providers/database-provider';
import { useWorkspaceState } from '@/providers/workspace-provider';
import { useSizeClass } from '@/theme/size-class';

export default function TabsLayout() {
  const { workspace } = useWorkspaceState();
  const size = useSizeClass();
  const db = useDb();
  // When the app opens or returns to the front: read the store's subscriptions (local, cheap)
  // and re-check an Opero Pro code at most daily.
  useEffect(() => {
    const check = () => syncStorePurchases(db).catch(() => undefined).then(() => refreshLicense(db)).catch(() => undefined);
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, [db]);
  // Android: on Today, the first Back shows a hint and only a second Back within 2 s leaves.
  const pathname = usePathname();
  const lastBack = useRef(0);
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (pathname !== '/') return false;
        const now = Date.now();
        if (now - lastBack.current < 2000) return false;
        lastBack.current = now;
        ToastAndroid.show('Press back again to exit', ToastAndroid.SHORT);
        return true;
      });
      return () => sub.remove();
    }, [pathname]),
  );
  if (!workspace) return <Redirect href="/onboarding" />;
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, tabBarPosition: size === 'expanded' ? 'left' : 'bottom' }}>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="customers" options={{ title: 'Customers' }} />
      <Tabs.Screen name="documents" options={{ title: 'Documents' }} />
      <Tabs.Screen name="more" options={{ title: 'More' }} />
    </Tabs>
  );
}
