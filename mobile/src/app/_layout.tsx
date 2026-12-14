import { DarkTheme, ThemeProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { OfflineScreen } from '@/components/offline-screen';
import { Colors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/context/auth-context';

SplashScreen.preventAutoHideAsync().catch(() => {
  /* splash already hidden — safe to ignore */
});

const LoveMapTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Colors.purple,
    background: Colors.background,
    card: Colors.backgroundSecondary,
    text: Colors.text,
    border: Colors.surfaceBorderMuted,
    notification: Colors.pink,
  },
};

/**
 * Signed-in and signed-out screens are separated with route guards: a signed-out user can't open
 * a signed-in screen (even by deep link), and signing in or out switches stacks automatically.
 */
function RootNavigator() {
  const { state, retry } = useAuth();

  useEffect(() => {
    // Keep the splash up until the saved session has been restored (or found missing).
    if (state.status !== 'loading') SplashScreen.hideAsync().catch(() => {});
  }, [state.status]);

  if (state.status === 'offline') return <OfflineScreen message={state.message} onRetry={retry} />;

  const signedIn = state.status === 'signedIn';
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.background } }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="verify-email" options={{ presentation: 'modal' }} />
        <Stack.Screen name="account/change-password" />
        <Stack.Screen name="account/delete-account" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: Colors.background }}>
      <ThemeProvider value={LoveMapTheme}>
        <StatusBar style="light" />
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
