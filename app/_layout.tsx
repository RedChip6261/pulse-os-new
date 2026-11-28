/**
 * Pulse OS — Root Layout
 * Expo Router with tab navigation and global providers.
 */

import { Stack } from 'expo-router';
import { Providers } from '@/components/Providers';
import { useStore } from '@/store';
import { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { migrateFromLegacy } from '@/services/storage';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const initialized = useStore((s) => s.initialized);
  const setInitialized = useStore((s) => s.setInitialized);
  const setError = useStore((s) => s.setError);

  useEffect(() => {
    let mounted = true;

    async function init() {
      try {
        await migrateFromLegacy();

        // Load persisted data into store (handled by persist middleware)
        // But we need to ensure browser tabs are loaded
        const { loadBrowserTabs, loadActiveBrowserTab, loadSessions } = await import('@/services/storage');

        const [browserTabs, activeBrowserTab, sessions] = await Promise.all([
          loadBrowserTabs(),
          loadActiveBrowserTab(),
          loadSessions(),
        ]);

        if (!mounted) return;

        browserTabs.forEach(tab => useStore.getState().addBrowserTab(tab));
        useStore.getState().setActiveBrowserTab(activeBrowserTab);

        // Restore active session
        if (sessions.length > 0) {
          const activeSession = sessions.find(s => s.id === useStore.getState().activeSessionId) || sessions[0];
          useStore.getState().switchSession(activeSession.id);
        }

        setInitialized(true);
        await SplashScreen.hideAsync();
      } catch (e: any) {
        if (mounted) {
          setError(e.message || 'Failed to initialize');
          await SplashScreen.hideAsync();
        }
      }
    }

    init();

    return () => { mounted = false; };
  }, [setInitialized, setError]);

  if (!initialized) {
    return null;
  }

  return (
    <Providers>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
        <Stack.Screen name="model-manager" options={{ presentation: 'modal' }} />
        <Stack.Screen name="export-import" options={{ presentation: 'modal' }} />
        <Stack.Screen name="onboarding" options={{ presentation: 'modal' }} />
      </Stack>
    </Providers>
  );
}