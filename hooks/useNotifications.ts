/**
 * Pulse OS — Notifications Hook
 * Local notifications with exact alarms, repeats, and actions.
 */

import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import * as Device from 'expo-device';
import { Platform, PermissionsAndroid } from 'react-native';
import { useStore } from '@/store';
import { useEffect, useCallback } from 'react';
import type { Notification, Reminder } from '@/types';

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const NOTIFICATION_TASK = 'PULSE_NOTIFICATION_TASK';

export function useNotifications() {
  const { settings, reminders, addNotification, removeNotification } = useStore.getState();
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [notificationPermissions, setNotificationPermissions] = useState<Notifications.NotificationPermissionsStatus | null>(null);

  // Initialize notifications
  useEffect(() => {
    initializeNotifications();
    setupNotificationListeners();

    return () => {
      Notifications.removeAllNotificationListeners();
    };
  }, []);

  async function initializeNotifications(): Promise<void> {
    if (!Device.isDevice) {
      console.log('Notifications only work on physical device');
      return;
    }

    // Request permissions
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
          allowCriticalAlerts: true,
        },
      });
      finalStatus = status;
    }

    setNotificationPermissions({
      granted: finalStatus === 'granted',
      canAskAgain: finalStatus !== 'denied',
      status: finalStatus,
    });

    if (finalStatus !== 'granted') {
      console.log('Notification permissions not granted');
      return;
    }

    // Configure Android channel
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('pulse-reminders', {
        name: 'Pulse Reminders',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#6366F1',
        sound: 'default',
        enableVibrate: true,
        enableLights: true,
        showBadge: true,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        bypassDnd: true,
      });

      await Notifications.setNotificationChannelAsync('pulse-alerts', {
        name: 'Pulse Alerts',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 500, 250, 500],
        lightColor: '#EF4444',
        sound: 'default',
        enableVibrate: true,
        enableLights: true,
        showBadge: true,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        bypassDnd: true,
      });

      // Exact alarm permission for Android 12+
      if (Platform.Version >= 31) {
        const exactAlarmPermission = await PermissionsAndroid.check('android.permission.SCHEDULE_EXACT_ALARM');
        if (!exactAlarmPermission) {
          await PermissionsAndroid.request('android.permission.SCHEDULE_EXACT_ALARM');
        }
      }
    }

    // Get push token (optional, for future cloud sync)
    try {
      const token = await Notifications.getExpoPushTokenAsync({
        projectId: 'pulse-os', // Would need actual project ID
      });
      setExpoPushToken(token.data);
    } catch (e) {
      console.log('Push token not available:', e);
    }
  }

  function setupNotificationListeners(): void {
    // Foreground notification received
    Notifications.addNotificationReceivedListener(handleNotificationReceived);

    // User tapped notification
    Notifications.addNotificationResponseReceivedListener(handleNotificationResponse);

    // Background task for reminders (if using TaskManager)
    // TaskManager.defineTask(NOTIFICATION_TASK, () => { ... });
  }

  function handleNotificationReceived(notification: Notifications.Notification): void {
    console.log('Notification received:', notification.request.content.title);
    // Could update UI, play sound, etc.
  }

  function handleNotificationResponse(response: Notifications.NotificationResponse): void {
    const data = response.notification.request.content.data;
    console.log('Notification response:', data);

    // Handle actions
    if (data?.action === 'snooze' && data?.reminderId) {
      snoozeReminder(data.reminderId, 10);
    } else if (data?.action === 'done' && data?.reminderId) {
      markReminderDone(data.reminderId);
    } else if (data?.action === 'open' && data?.url) {
      // Open URL in browser
      const { setActiveTab } = useStore.getState();
      setActiveTab('browser');
      const { setBrowserState } = useStore.getState();
      setBrowserState({ goal: `Open ${data.url}`, status: 'running' });
    }
  }

  // ========================================================================
  // REMINDER SCHEDULING
  // ========================================================================

  const scheduleReminder = useCallback(async (reminder: Reminder): Promise<string> => {
    if (!settings.voiceOn && !settings.haptics) {
      // Still schedule silently
    }

    const trigger: Notifications.NotificationTriggerInput = {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(1, Math.ceil((reminder.when - Date.now()) / 1000)),
      repeats: reminder.repeat !== 'none',
    };

    // For exact time triggers, use DATE trigger
    if (reminder.repeat === 'none') {
      const date = new Date(reminder.when);
      trigger.type = Notifications.SchedulableTriggerInputTypes.DATE;
      (trigger as any).date = date;
      (trigger as any).repeats = false;
    } else {
      // Repeat triggers
      switch (reminder.repeat) {
        case 'daily':
          trigger.type = Notifications.SchedulableTriggerInputTypes.DAILY;
          break;
        case 'weekly':
          trigger.type = Notifications.SchedulableTriggerInputTypes.WEEKLY;
          break;
        case 'monthly':
          // Monthly not directly supported, use custom
          break;
      }
    }

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: reminder.title,
        body: reminder.description || 'Time for your reminder!',
        sound: reminder.sound || 'default',
        priority: reminder.priority === 'urgent' ? Notifications.AndroidNotificationPriority.MAX : Notifications.AndroidNotificationPriority.HIGH,
        data: {
          reminderId: reminder.id,
          action: 'reminder',
        },
        categoryIdentifier: 'reminder',
      },
      trigger,
    });

    // Add actions for Android
    if (Platform.OS === 'android') {
      await Notifications.setNotificationCategoryAsync('reminder', [
        {
          identifier: 'done',
          buttonTitle: '✓ Done',
          options: { isDestructive: false, isAuthenticationRequired: false },
        },
        {
          identifier: 'snooze',
          buttonTitle: '⏰ Snooze 10m',
          options: { isDestructive: false, isAuthenticationRequired: false },
        },
      ]);
    }

    // Store notification ID for cancellation
    const notification: Notification = {
      id: notificationId,
      title: reminder.title,
      body: reminder.description || '',
      data: { reminderId: reminder.id },
      trigger: { type: 'time', timestamp: reminder.when, repeats: reminder.repeat !== 'none' },
      categoryId: 'reminder',
    };
    addNotification(notification);

    return notificationId;
  }, [settings, addNotification]);

  const cancelReminder = useCallback(async (reminderId: string): Promise<void> => {
    // Find and cancel notification
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const notif of scheduled) {
      if (notif.content.data?.reminderId === reminderId) {
        await Notifications.cancelScheduledNotificationAsync(notif.identifier);
      }
    }
    // Also remove from store
    removeNotification(reminderId);
  }, [removeNotification]);

  const snoozeReminder = useCallback(async (reminderId: string, minutes: number): Promise<void> => {
    const { reminders, updateReminder } = useStore.getState();
    const reminder = reminders.find(r => r.id === reminderId);
    if (reminder) {
      const newWhen = Date.now() + minutes * 60 * 1000;
      updateReminder(reminderId, { when: newWhen });
      await cancelReminder(reminderId);
      await scheduleReminder({ ...reminder, when: newWhen });
    }
  }, [cancelReminder, scheduleReminder]);

  const markReminderDone = useCallback(async (reminderId: string): Promise<void> => {
    const { markReminderDone: storeMarkDone, cancelReminder: storeCancel } = useStore.getState();
    storeMarkDone(reminderId);
    await cancelReminder(reminderId);
  }, [cancelReminder]);

  const rescheduleAllReminders = useCallback(async (): Promise<void> => {
    // Cancel all
    await Notifications.cancelAllScheduledNotificationsAsync();

    // Reschedule active reminders
    const now = Date.now();
    for (const reminder of reminders) {
      if (!reminder.done && reminder.when > now) {
        await scheduleReminder(reminder);
      }
    }
  }, [reminders, scheduleReminder]);

  // ========================================================================
  // GENERAL NOTIFICATIONS
  // ========================================================================

  const sendLocalNotification = useCallback(async (
    title: string,
    body: string,
    data?: Record<string, any>,
    options?: {
      sound?: string;
      priority?: 'min' | 'low' | 'default' | 'high' | 'max';
      channelId?: string;
      actions?: Array<{ id: string; title: string; destructive?: boolean }>;
    }
  ): Promise<string> => {
    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: options?.sound || 'default',
        priority: options?.priority || 'default',
        data: { ...data, action: 'notification' },
        categoryIdentifier: options?.channelId || 'general',
      },
      trigger: null, // Immediate
    });

    return notificationId;
  }, []);

  const sendScheduledNotification = useCallback(async (
    title: string,
    body: string,
    when: number,
    data?: Record<string, any>,
    options?: { repeats?: boolean; sound?: string; channelId?: string }
  ): Promise<string> => {
    const trigger: Notifications.NotificationTriggerInput = {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(when),
      repeats: options?.repeats || false,
    };

    return Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: options?.sound || 'default',
        data: { ...data, action: 'scheduled' },
        categoryIdentifier: options?.channelId || 'general',
      },
      trigger,
    });
  }, []);

  const cancelAllNotifications = useCallback(async (): Promise<void> => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    // Clear store
    // Note: would need access to store's clearNotifications
  }, []);

  const getScheduledNotifications = useCallback(async (): Promise<Notifications.NotificationRequest[]> => {
    return Notifications.getAllScheduledNotificationsAsync();
  }, []);

  const getDeliveredNotifications = useCallback(async (): Promise<Notifications.Notification[]> => {
    return Notifications.getPresentedNotificationsAsync();
  }, []);

  const dismissNotification = useCallback(async (notificationId: string): Promise<void> => {
    await Notifications.dismissNotificationAsync(notificationId);
  }, []);

  const dismissAllNotifications = useCallback(async (): Promise<void> => {
    await Notifications.dismissAllNotificationsAsync();
  }, []);

  const setBadgeCount = useCallback(async (count: number): Promise<void> => {
    await Notifications.setBadgeCountAsync(count);
  }, []);

  // ========================================================================
  // PERMISSION HELPERS
  // ========================================================================

  const requestPermissions = useCallback(async (): Promise<boolean> => {
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  }, []);

  const getPermissions = useCallback(async (): Promise<Notifications.NotificationPermissionsStatus> => {
    return Notifications.getPermissionsAsync();
  }, []);

  return {
    // State
    expoPushToken,
    notificationPermissions,

    // Reminder scheduling
    scheduleReminder,
    cancelReminder,
    snoozeReminder,
    markReminderDone,
    rescheduleAllReminders,

    // General notifications
    sendLocalNotification,
    sendScheduledNotification,
    cancelAllNotifications,
    getScheduledNotifications,
    getDeliveredNotifications,
    dismissNotification,
    dismissAllNotifications,
    setBadgeCount,

    // Permissions
    requestPermissions,
    getPermissions,
  };
}

// Need to import useState
import { useState } from 'react';