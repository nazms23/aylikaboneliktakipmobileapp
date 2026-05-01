import React, { useEffect, useState } from 'react';
import { useColorScheme, View, ActivityIndicator } from 'react-native';
import { PaperProvider, adaptNavigationTheme } from 'react-native-paper';
import {
  DarkTheme as NavDark,
  DefaultTheme as NavLight,
  ThemeProvider,
} from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import 'react-native-reanimated';

import { lightTheme, darkTheme } from '@/src/theme';
import { getDb } from '@/src/db';
import { useSubscriptions } from '@/src/store/subscriptions';
import { useSettings } from '@/src/store/settings';
import { ensurePermission, rescheduleAll } from '@/src/lib/notifications';
import { LockScreen } from '@/src/components/LockScreen';

export const unstable_settings = {
  anchor: '(tabs)',
};

const { LightTheme: NavPaperLight, DarkTheme: NavPaperDark } = adaptNavigationTheme({
  reactNavigationLight: NavLight,
  reactNavigationDark: NavDark,
});

export default function RootLayout() {
  const systemScheme = useColorScheme();
  const themeMode = useSettings((s) => s.settings.theme_mode);
  const biometricLock = useSettings((s) => s.settings.biometric_lock);
  const effectiveScheme = themeMode === 'system' ? systemScheme : themeMode;
  const isDark = effectiveScheme === 'dark';
  const paperTheme = isDark ? darkTheme : lightTheme;
  const navTheme = isDark ? NavPaperDark : NavPaperLight;
  const [ready, setReady] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        await getDb();
        await useSettings.getState().load();
        await useSubscriptions.getState().load();
        const settings = useSettings.getState().settings;
        if (settings.notifications_enabled) {
          await ensurePermission();
          await rescheduleAll(useSubscriptions.getState().items, settings);
        }
        if (!settings.biometric_lock) setUnlocked(true);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: paperTheme.colors.background }}>
        <ActivityIndicator size="large" color={paperTheme.colors.primary} />
      </View>
    );
  }

  const showLock = biometricLock && !unlocked;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PaperProvider theme={paperTheme}>
          <ThemeProvider value={navTheme}>
            {showLock ? (
              <LockScreen onUnlock={() => setUnlocked(true)} />
            ) : (
              <Stack>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen
                  name="subscription/catalog"
                  options={{ title: 'Abonelik seç', presentation: 'modal' }}
                />
                <Stack.Screen
                  name="subscription/new"
                  options={{ title: 'Yeni abonelik' }}
                />
                <Stack.Screen
                  name="subscription/[id]"
                  options={{ title: 'Abonelik' }}
                />
              </Stack>
            )}
            <StatusBar style={isDark ? 'light' : 'dark'} />
          </ThemeProvider>
        </PaperProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
