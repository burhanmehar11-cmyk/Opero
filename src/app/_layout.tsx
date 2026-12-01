// Import single weights (not the package index) so only the 6 fonts we use are bundled.
import { Fraunces_400Regular } from '@expo-google-fonts/fraunces/400Regular';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import { DarkTheme, DefaultTheme, ThemeProvider as NavThemeProvider } from 'expo-router/react-navigation';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ErrorState } from '@/components/states';
import { initNotifications, reconcileReminders } from '@/features/notifications/reminders';
import { DatabaseProvider, useDb } from '@/providers/database-provider';
import { useWorkspaceState, WorkspaceProvider } from '@/providers/workspace-provider';
import { darkColors, lightColors } from '@/theme/colors';
import { fonts } from '@/theme/tokens';
import { ThemeProvider, useTheme } from '@/theme/theme-provider';

SplashScreen.preventAutoHideAsync().catch(() => {});
initNotifications();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Fraunces_400Regular, Fraunces_600SemiBold,
  });
  if (!fontsLoaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <DatabaseProvider
        fallback={null}
        onError={(e) => (
          <ThemeProvider preference="system">
            <View style={{ flex: 1, justifyContent: 'center', backgroundColor: lightColors.background }}>
              <ErrorState message={`Opero couldn't open its local database. ${e.message}`} />
            </View>
          </ThemeProvider>
        )}
      >
        <WorkspaceProvider>
          <ThemedApp />
        </WorkspaceProvider>
      </DatabaseProvider>
    </SafeAreaProvider>
  );
}

function ThemedApp() {
  const { settings, ready } = useWorkspaceState();
  return (
    <ThemeProvider preference={settings.theme}>
      <AppStack ready={ready} />
    </ThemeProvider>
  );
}

function AppStack({ ready }: { ready: boolean }) {
  const { dark, colors } = useTheme();
  const db = useDb();
  const { workspace } = useWorkspaceState();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [colors.background]);

  // Keep OS reminders in sync with the database (after restore, reinstall, permission grant).
  useEffect(() => {
    if (workspace) reconcileReminders(db, workspace.id);
  }, [db, workspace?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tapping a reminder opens the task.
  const lastResponse = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = (lastResponse?.notification.request.content.data as { url?: unknown } | undefined)?.url;
    if (ready && workspace && typeof url === 'string' && url.startsWith('/tasks/')) {
      router.push(url as never);
    }
  }, [lastResponse, ready, workspace]);

  const navTheme = useMemo(() => {
    const base = dark ? DarkTheme : DefaultTheme;
    const c = dark ? darkColors : lightColors;
    return { ...base, colors: { ...base.colors, primary: c.primary, background: c.background, card: c.background, text: c.text, border: c.border, notification: c.accent } };
  }, [dark]);

  if (!ready) return null;

  const header = {
    headerStyle: { backgroundColor: colors.background },
    headerTitleStyle: { fontFamily: fonts.semibold, color: colors.text },
    headerTintColor: colors.primary,
    headerShadowVisible: false,
    headerBackButtonDisplayMode: 'minimal' as const,
    contentStyle: { backgroundColor: colors.background },
  };

  return (
    <NavThemeProvider value={navTheme}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={header}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="capture" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        <Stack.Screen name="customers/[id]" options={{ title: '' }} />
        <Stack.Screen name="customers/edit" options={{ presentation: 'modal', title: 'Customer' }} />
        <Stack.Screen name="customers/note" options={{ presentation: 'modal', title: 'Note' }} />
        <Stack.Screen name="tasks/index" options={{ title: 'Tasks' }} />
        <Stack.Screen name="tasks/[id]" options={{ title: 'Task' }} />
        <Stack.Screen name="tasks/edit" options={{ presentation: 'modal', title: 'Task' }} />
        <Stack.Screen name="documents/[id]" options={{ title: '' }} />
        <Stack.Screen name="documents/item" options={{ presentation: 'modal', title: 'Line item' }} />
        <Stack.Screen name="documents/payment" options={{ presentation: 'modal', title: 'Record payment' }} />
        <Stack.Screen name="email" options={{ presentation: 'modal', title: 'Email draft' }} />
        <Stack.Screen name="search" options={{ title: 'Search' }} />
        <Stack.Screen name="history" options={{ title: 'Capture history' }} />
        <Stack.Screen name="settings/business" options={{ title: 'Business profile' }} />
        <Stack.Screen name="settings/backup" options={{ title: 'Backup & restore' }} />
        <Stack.Screen name="settings/privacy" options={{ title: 'Privacy & data' }} />
        <Stack.Screen name="settings/plan" options={{ title: 'Plan' }} />
        <Stack.Screen name="settings/about" options={{ title: 'About Opero' }} />
      </Stack>
    </NavThemeProvider>
  );
}
