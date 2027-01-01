// Import single weights (not the package index) so only the 6 fonts we use are bundled.
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { InstrumentSans_400Regular } from '@expo-google-fonts/instrument-sans/400Regular';
import { InstrumentSans_500Medium } from '@expo-google-fonts/instrument-sans/500Medium';
import { InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans/600SemiBold';
import { InstrumentSans_700Bold } from '@expo-google-fonts/instrument-sans/700Bold';
import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif/400Regular';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import { DarkTheme, DefaultTheme, ThemeProvider as NavThemeProvider } from 'expo-router/react-navigation';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ErrorState } from '@/components/states';
import { useOrientationPolicy } from '@/features/device/orientation';
import { reconcileInvoiceAlerts } from '@/features/notifications/invoice-alerts';
import { initNotifications, reconcileReminders } from '@/features/notifications/reminders';
import { onChange } from '@/db/events';
import { DatabaseProvider, useDb } from '@/providers/database-provider';
import { useWorkspaceState, WorkspaceProvider } from '@/providers/workspace-provider';
import { darkColors, lightColors } from '@/theme/colors';
import { fonts } from '@/theme/tokens';
import { ThemeProvider, useTheme } from '@/theme/theme-provider';

SplashScreen.preventAutoHideAsync().catch(() => {});

const SETTINGS_ROUTES = [
  'settings/business', 'settings/documents', 'settings/region', 'settings/appearance', 'settings/reminders',
  'settings/capture', 'settings/billing', 'settings/data', 'settings/privacy', 'settings/help', 'settings/legal', 'settings/about',
];
initNotifications();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold, InstrumentSans_700Bold,
    InstrumentSerif_400Regular, Fraunces_600SemiBold,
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
  useOrientationPolicy();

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

  // Invoice due-date alerts follow invoices and payments (debounced; local only).
  useEffect(() => {
    if (!workspace) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = () => {
      clearTimeout(timer);
      timer = setTimeout(() => reconcileInvoiceAlerts(db, workspace), 2000);
    };
    run();
    const off = onChange((t) => (t.has('documents') || t.has('payment_records')) && run());
    return () => { clearTimeout(timer); off(); };
  }, [db, workspace]);

  // Tapping a reminder opens the task; an invoice alert opens the invoice.
  const lastResponse = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = (lastResponse?.notification.request.content.data as { url?: unknown } | undefined)?.url;
    if (ready && workspace && typeof url === 'string' && (url.startsWith('/tasks/') || url.startsWith('/documents/'))) {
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
    headerTintColor: colors.textMuted,
    headerShadowVisible: false,
    headerBackButtonDisplayMode: 'default' as const,
    headerTitle: '',
    headerBackTitleStyle: { fontFamily: fonts.medium },
    contentStyle: { backgroundColor: colors.background },
    // Android's default is a plain fade; use the native slide so navigation has direction.
    animation: Platform.OS === 'android' ? ('ios_from_right' as const) : ('default' as const),
  };

  // Modals rise from the bottom on Android (iOS keeps its native sheet).
  const sheet = { presentation: 'modal' as const, ...(Platform.OS === 'android' ? { animation: 'slide_from_bottom' as const } : {}) };

  return (
    <NavThemeProvider value={navTheme}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={header}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Back' }} />
        <Stack.Screen name="capture" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        <Stack.Screen name="paywall" options={{ ...sheet, headerShown: false }} />
        <Stack.Screen name="customers/[id]" options={{ headerBackTitle: 'Customers' }} />
        <Stack.Screen name="send" options={sheet} />
        <Stack.Screen name="customers/edit" options={sheet} />
        <Stack.Screen name="customers/note" options={sheet} />
        <Stack.Screen name="tasks/index" options={{ headerBackTitle: 'Back' }} />
        <Stack.Screen name="tasks/[id]" options={{ headerBackTitle: 'Tasks' }} />
        <Stack.Screen name="tasks/edit" options={sheet} />
        <Stack.Screen name="documents/[id]" options={{ headerBackTitle: 'Documents' }} />
        <Stack.Screen name="documents/preview" options={{ headerBackTitle: 'Back' }} />
        <Stack.Screen name="documents/item" options={sheet} />
        <Stack.Screen name="documents/specs" options={sheet} />
        <Stack.Screen name="documents/payment" options={{ ...sheet, headerShown: false }} />
        <Stack.Screen name="documents/pay" options={{ headerBackTitle: 'Back' }} />
        <Stack.Screen name="email" options={sheet} />
        <Stack.Screen name="chase" options={{ headerBackTitle: 'Back' }} />
        <Stack.Screen name="recurring/index" options={{ headerBackTitle: 'Back' }} />
        <Stack.Screen name="expenses/index" options={{ headerBackTitle: 'Back' }} />
        <Stack.Screen name="expenses/edit" options={sheet} />
        <Stack.Screen name="reports" options={{ headerBackTitle: 'Back' }} />
        <Stack.Screen name="tools" options={{ headerBackTitle: 'Back' }} />
        <Stack.Screen name="recurring/edit" options={sheet} />
        <Stack.Screen name="remind" options={sheet} />
        <Stack.Screen name="search" options={{ headerBackTitle: 'Back' }} />
        <Stack.Screen name="history" options={{ headerBackTitle: 'Back' }} />
        <Stack.Screen name="plans" options={{ headerBackTitle: 'Back' }} />
        <Stack.Screen name="templates" options={{ headerBackTitle: 'Back', title: '' }} />
        <Stack.Screen name="signatures/index" options={{ headerBackTitle: 'Back', title: '' }} />
        <Stack.Screen name="signatures/draw" options={sheet} />
        <Stack.Screen name="documents/sign" options={sheet} />
        <Stack.Screen name="documents/customize" options={{ headerBackTitle: 'Back', title: 'Customize' }} />
        <Stack.Screen name="items/index" options={{ headerBackTitle: 'Back', title: '' }} />
        <Stack.Screen name="items/edit" options={sheet} />
        <Stack.Screen name="texts/index" options={{ headerBackTitle: 'Back', title: '' }} />
        <Stack.Screen name="texts/edit" options={sheet} />
        <Stack.Screen name="redeem" options={sheet} />
        {SETTINGS_ROUTES.map((name) => (
          <Stack.Screen key={name} name={name} options={{ headerBackTitle: 'More' }} />
        ))}
      </Stack>
    </NavThemeProvider>
  );
}
