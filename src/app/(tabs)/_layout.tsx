import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { TabBar } from '@/components/tab-bar';
import { refreshLicense } from '@/features/billing/web-license';
import { useDb } from '@/providers/database-provider';
import { useWorkspaceState } from '@/providers/workspace-provider';

export default function TabsLayout() {
  const { workspace } = useWorkspaceState();
  const db = useDb();
  // Re-check an Opero Pro code at most daily, when the app opens or comes back to the front.
  useEffect(() => {
    const check = () => refreshLicense(db).catch(() => undefined);
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, [db]);
  if (!workspace) return <Redirect href="/onboarding" />;
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="customers" options={{ title: 'Customers' }} />
      <Tabs.Screen name="documents" options={{ title: 'Documents' }} />
      <Tabs.Screen name="more" options={{ title: 'More' }} />
    </Tabs>
  );
}
