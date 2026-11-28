/**
 * Pulse OS — Root Providers
 * Wraps app with all necessary context providers.
 */

import { ReactNode, useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ReanimatedWrapper } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useStore } from '@/store';
import { loadSettings, loadProfile, loadMessages, loadMemories, loadKnowledge, loadReminders, loadTasks, loadBrowser, loadBrowserTabs, loadActiveBrowserTab, loadLLMState, loadDownloadedModels, loadNotifications, loadSessions, migrateFromLegacy } from '@/services/storage';
import { localLLM } from '@/services/llm';
import { initializeNotifications } from '@/hooks/useNotifications';
import * as Notifications from 'expo-notifications';
import * as Speech from 'expo-speech';
import * as SpeechRecognition from 'expo-speech-recognition';

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  const {
    setInitialized,
    setError,
    updateSettings,
    updateProfile,
    updateMessage,
    addMessage,
    setComputerState,
    setActiveBrowserTab,
    setVoiceState,
    setLLMState,
    setAvailableModels,
    setDownloadedModels,
    addBrowserTab,
    setShowOnboarding,
    settings,
  } = useStore();

  useEffect(() => {
    let mounted = true;

    async function initializeApp() {
      try {
        // Run migration first
        await migrateFromLegacy();

        // Load all persisted data in parallel
        const [
          storedSettings,
          storedProfile,
          storedMessages,
          storedMemories,
          storedKnowledge,
          storedReminders,
          storedTasks,
          storedBrowser,
          storedBrowserTabs,
          storedActiveBrowserTab,
          storedLLMState,
          storedDownloadedModels,
          storedNotifications,
          storedSessions,
        ] = await Promise.all([
          loadSettings(),
          loadProfile(),
          loadMessages(),
          loadMemories(),
          loadKnowledge(),
          loadReminders(),
          loadTasks(),
          loadBrowser(),
          loadBrowserTabs(),
          loadActiveBrowserTab(),
          loadLLMState(),
          loadDownloadedModels(),
          loadNotifications(),
          loadSessions(),
        ]);

        if (!mounted) return;

        // Apply settings
        updateSettings({ ...DEFAULT_SETTINGS, ...storedSettings });
        updateProfile(storedProfile);

        // Restore messages (handled by persist middleware but we set sessions)
        // The store's persist middleware handles messages, memories, knowledge, reminders, tasks

        // Restore browser state
        setComputerState(storedBrowser);
        storedBrowserTabs.forEach(tab => addBrowserTab(tab));
        setActiveBrowserTab(storedActiveBrowserTab);

        // Restore LLM state
        if (storedLLMState.modelId) {
          setLLMState({ ...storedLLMState, loaded: false });
        }
        setDownloadedModels(storedDownloadedModels);

        // Restore notifications
        // (handled by store persist)

        // Restore sessions
        // (handled by store persist)

        // Initialize services
        await Promise.all([
          initializeNotifications(),
          localLLM.initialize(),
        ]);

        // Load model catalog
        const { MODEL_CATALOG } = await import('@/services/llm');
        setAvailableModels(MODEL_CATALOG);

        // Check if first run
        if (storedSettings.firstRun) {
          setShowOnboarding(true);
          updateSettings({ firstRun: false });
        }

        setInitialized(true);
      } catch (e: any) {
        if (mounted) {
          setError(e.message || 'Failed to initialize app');
          console.error('Initialization error:', e);
        }
      }
    }

    initializeApp();

    return () => { mounted = false; };
  }, []);

  // Handle app lifecycle
  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(() => {});

    return () => {
      subscription.remove();
      Speech.stop();
      SpeechRecognition.abort();
    };
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ReanimatedWrapper>
        <SafeAreaProvider>{children}</SafeAreaProvider>
      </ReanimatedWrapper>
    </GestureHandlerRootView>
  );
}

// Need DEFAULT_SETTINGS
import { DEFAULT_SETTINGS } from '@/types';