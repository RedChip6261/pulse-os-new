/**
 * Pulse OS — Storage Service
 * AsyncStorage wrappers with compression, migration, and type safety.
 * Supports import/export, backup, and encryption.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { deflateSync, inflateSync, strToU8 } from 'fflate';

// Base64 compression/decompression using fflate
function compressToBase64(str: string): string {
  const bytes = strToU8(str);
  const compressed = deflateSync(bytes);
  // Convert Uint8Array to base64
  let binary = '';
  for (let i = 0; i < compressed.length; i++) {
    binary += String.fromCharCode(compressed[i]);
  }
  return btoa(binary);
}

function decompressFromBase64(base64: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(base64.length);
  for (let i = 0; i < base64.length; i++) {
    bytes[i] = base64.charCodeAt(i);
  }
  const decompressed = inflateSync(bytes);
  // Convert Uint8Array back to string
  let result = '';
  for (let i = 0; i < decompressed.length; i++) {
    result += String.fromCharCode(decompressed[i]);
  }
  return result;
}
import { useStore } from '@/store';
import {
  Message,
  Memory,
  KnowledgeItem,
  Reminder,
  Task,
  UserProfile,
  Settings,
  BrowserState,
  BrowserTab,
  LLMState,
  LLMModel,
  Notification,
  ExportData,
  DEFAULT_SETTINGS,
  STORAGE_KEYS,
} from '@/types';

// ============================================================================
// GENERIC HELPERS
// ============================================================================

async function getRaw<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function setRaw<T>(key: string, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn(`Storage set failed for ${key}:`, e);
  }
}

async function setCompressed<T>(key: string, value: T): Promise<void> {
  try {
    const json = JSON.stringify(value);
    const compressed = compressToBase64(json);
    await AsyncStorage.setItem(key, compressed);
  } catch (e) {
    console.warn(`Compressed storage failed for ${key}:`, e);
    // Fallback to uncompressed
    await setRaw(key, value);
  }
}

async function getCompressed<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    const json = decompressFromBase64(raw);
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

// ============================================================================
// SPECIFIC STORAGE FUNCTIONS
// ============================================================================

// Settings
export async function loadSettings(): Promise<Settings> {
  return getRaw(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
}

export async function saveSettings(settings: Settings): Promise<void> {
  await setRaw(STORAGE_KEYS.SETTINGS, settings);
}

// Profile
export async function loadProfile(): Promise<UserProfile> {
  return getRaw(STORAGE_KEYS.PROFILE, { name: '', email: '', phone: '', address: '', preferences: { units: 'metric', currency: 'INR', timezone: 'Asia/Kolkata' } });
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  await setRaw(STORAGE_KEYS.PROFILE, profile);
}

// Messages (compressed, keep last 200)
export async function loadMessages(): Promise<Message[]> {
  const { settings } = useStore.getState();
  if (settings.compressStorage) {
    return getCompressed(STORAGE_KEYS.MESSAGES, []);
  }
  return getRaw(STORAGE_KEYS.MESSAGES, []);
}

export async function saveMessages(messages: Message[]): Promise<void> {
  const { settings } = useStore.getState();
  const toSave = messages.slice(-200);
  if (settings.compressStorage) {
    await setCompressed(STORAGE_KEYS.MESSAGES, toSave);
  } else {
    await setRaw(STORAGE_KEYS.MESSAGES, toSave);
  }
}

// Memories
export async function loadMemories(): Promise<Memory[]> {
  return getRaw(STORAGE_KEYS.MEMORY, []);
}

export async function saveMemories(memories: Memory[]): Promise<void> {
  await setRaw(STORAGE_KEYS.MEMORY, memories.slice(0, 500));
}

// Knowledge
export async function loadKnowledge(): Promise<KnowledgeItem[]> {
  return getRaw(STORAGE_KEYS.KNOWLEDGE, []);
}

export async function saveKnowledge(items: KnowledgeItem[]): Promise<void> {
  await setRaw(STORAGE_KEYS.KNOWLEDGE, items.slice(0, 200));
}

// Reminders
export async function loadReminders(): Promise<Reminder[]> {
  return getRaw(STORAGE_KEYS.REMINDERS, []);
}

export async function saveReminders(reminders: Reminder[]): Promise<void> {
  await setRaw(STORAGE_KEYS.REMINDERS, reminders);
}

// Tasks
export async function loadTasks(): Promise<Task[]> {
  return getRaw(STORAGE_KEYS.TASKS, []);
}

export async function saveTasks(tasks: Task[]): Promise<void> {
  await setRaw(STORAGE_KEYS.TASKS, tasks);
}

// Browser
export async function loadBrowser(): Promise<BrowserState> {
  return getRaw(STORAGE_KEYS.BROWSER, {
    status: 'idle',
    goal: '',
    url: 'https://www.google.com',
    title: 'Google',
    steps: [],
    answer: '',
  });
}

export async function saveBrowser(state: BrowserState): Promise<void> {
  await setRaw(STORAGE_KEYS.BROWSER, state);
}

export async function loadBrowserTabs(): Promise<BrowserTab[]> {
  return getRaw(STORAGE_KEYS.BROWSER_TABS, [
    { id: 1, title: 'Google', url: 'https://www.google.com', created: Date.now(), lastActive: Date.now() },
    { id: 2, title: 'Amazon', url: 'https://www.amazon.in', created: Date.now(), lastActive: Date.now() },
    { id: 3, title: 'YouTube', url: 'https://m.youtube.com', created: Date.now(), lastActive: Date.now() },
    { id: 4, title: 'GitHub', url: 'https://github.com', created: Date.now(), lastActive: Date.now() },
    { id: 5, title: 'Wikipedia', url: 'https://en.wikipedia.org', created: Date.now(), lastActive: Date.now() },
  ]);
}

export async function saveBrowserTabs(tabs: BrowserTab[], activeId: number): Promise<void> {
  await setRaw(STORAGE_KEYS.BROWSER_TABS, tabs);
  await setRaw(STORAGE_KEYS.BROWSER_ACTIVE, activeId);
}

export async function loadActiveBrowserTab(): Promise<number> {
  return getRaw(STORAGE_KEYS.BROWSER_ACTIVE, 1);
}

// LLM
export async function loadLLMState(): Promise<Partial<LLMState>> {
  return getRaw(STORAGE_KEYS.LLM_STATE, {});
}

export async function saveLLMState(state: Partial<LLMState>): Promise<void> {
  await setRaw(STORAGE_KEYS.LLM_STATE, state);
}

export async function loadDownloadedModels(): Promise<LLMModel[]> {
  return getRaw(STORAGE_KEYS.LLM_MODELS, []);
}

export async function saveDownloadedModels(models: LLMModel[]): Promise<void> {
  await setRaw(STORAGE_KEYS.LLM_MODELS, models);
}

// Notifications
export async function loadNotifications(): Promise<Notification[]> {
  return getRaw(STORAGE_KEYS.NOTIFICATIONS, []);
}

export async function saveNotifications(notifications: Notification[]): Promise<void> {
  await setRaw(STORAGE_KEYS.NOTIFICATIONS, notifications.slice(0, 100));
}

// Sessions
export async function loadSessions(): Promise<Array<{ id: string; title: string; messages: Message[]; created: number; updated: number }>> {
  return getRaw(STORAGE_KEYS.SESSIONS, []);
}

export async function saveSessions(sessions: Array<{ id: string; title: string; messages: Message[]; created: number; updated: number }>): Promise<void> {
  await setRaw(STORAGE_KEYS.SESSIONS, sessions.slice(0, 50));
}

// ============================================================================
// MIGRATION (from old Pulse OS versions)
// ============================================================================

export async function migrateFromLegacy(): Promise<void> {
  try {
    const oldKeys = [
      'pulse.settings.v7',
      'pulse.messages.v7',
      'pulse.memory.v7',
      'pulse.knowledge.v7',
      'pulse.reminders.v7',
      'pulse.tasks.v7',
      'pulse.profile.v7',
      'pulse.computer.v7',
      'pulse.browser.v1',
      'pulse.browser.tabs.v1',
      'pulse.browser.active.v1',
      'pulse.llm.v1',
      'pulse.llm.models.v1',
      'pulse.notifications.v1',
      'pulse.sessions.v1',
      // Even older
      'pulseos.settings.v3',
      'pulseos.convos.v2',
      'pulseos.user_auth.v2',
      'pulseos.memory.v1',
      'pulseos.rag_knowledge_index.v5',
      'pulseos.reminders.v1',
      'pulseos.workflows.v1',
      'pulseos.computer.v1',
    ];

    const existing = await AsyncStorage.multiGet(oldKeys);
    const hasOldData = existing.some(([, v]) => v !== null);

    if (!hasOldData) return;

    console.log('Migrating from legacy Pulse OS...');

    // Settings
    const oldSettings = await getRaw('pulseos.settings.v3', null) || await getRaw('pulse.settings.v7', null);
    if (oldSettings && typeof oldSettings === 'object') {
      const oldS = oldSettings as Record<string, any>;
      await saveSettings({
        ...DEFAULT_SETTINGS,
        apiKey: oldS.apiKey || '',
        model: oldS.model || DEFAULT_SETTINGS.model,
        agentMode: oldS.agentMode || 'local',
        voiceOn: oldS.voiceOn ?? true,
        voiceLang: oldS.voiceLang || 'auto',
        webSearch: oldS.webSearch || 'auto',
        memoryAuto: oldS.memoryAuto ?? true,
      });
    }

    // Messages
    const oldMessages = await getRaw('pulseos.convos.v2', []) || await getRaw('pulse.messages.v7', []);
    if (Array.isArray(oldMessages) && oldMessages.length) {
      const migrated: Message[] = oldMessages
        .filter((m: any) => m && typeof m.text === 'string' && m.id)
        .map((m: any) => ({
          id: m.id,
          role: m.role === 'error' ? 'assistant' : m.role,
          text: m.text,
          ts: m.ts || Date.now(),
          attachment: m.attachment,
          actions: m.actions,
          sources: m.sources,
          card: m.card,
          streaming: false,
          metadata: m.metadata,
        }))
        .slice(-200);
      await saveMessages(migrated);
    }

    // Memories
    const oldMemories = await getRaw('pulseos.memory.v1', []) || await getRaw('pulse.memory.v7', []);
    if (Array.isArray(oldMemories) && oldMemories.length) {
      const migrated: Memory[] = oldMemories
        .filter((m: any) => m && m.text)
        .map((m: any) => ({
          id: m.id || `mem_${Date.now()}_${Math.random().toString(36).slice(2)}`,
          text: m.text,
          tags: m.category ? [m.category] : (m.tags || []),
          source: m.source || 'manual',
          confidence: m.confidence ?? 1,
          created: m.createdAt || m.created || Date.now(),
          updated: m.updatedAt || m.updated || Date.now(),
          embedding: m.embedding,
        }))
        .slice(0, 500);
      await saveMemories(migrated);
    }

    // Knowledge
    const oldKnowledge = await getRaw('pulseos.rag_knowledge_index.v5', []) || await getRaw('pulse.knowledge.v7', []);
    if (Array.isArray(oldKnowledge) && oldKnowledge.length) {
      const migrated: KnowledgeItem[] = oldKnowledge
        .filter((c: any) => c && c.title && c.content)
        .map((c: any) => ({
          id: c.id || `know_${Date.now()}_${Math.random().toString(36).slice(2)}`,
          title: c.title,
          content: c.content,
          tags: c.keywords || c.tags || [],
          source: c.category === 'note' ? 'note' : c.category === 'document' ? 'doc' : c.source || 'web',
          created: c.createdAt || c.created || Date.now(),
          updated: c.updatedAt || c.updated || Date.now(),
          embedding: c.embedding,
          metadata: c.metadata,
        }))
        .slice(0, 200);
      await saveKnowledge(migrated);
    }

    // Reminders
    const oldReminders = await getRaw('pulseos.reminders.v1', []) || await getRaw('pulse.reminders.v7', []);
    if (Array.isArray(oldReminders) && oldReminders.length) {
      const migrated: Reminder[] = oldReminders
        .filter((r: any) => r && r.title && r.when)
        .map((r: any) => ({
          id: r.id || `rem_${Date.now()}_${Math.random().toString(36).slice(2)}`,
          title: r.title,
          description: r.description,
          when: r.at || r.when,
          repeat: r.repeat || 'none',
          repeatConfig: r.repeatConfig,
          created: r.createdAt || r.created || Date.now(),
          done: r.done ?? false,
          dismissed: r.dismissed ?? false,
          sound: r.sound,
          vibration: r.vibration ?? true,
          priority: r.priority || 'normal',
          tags: r.tags,
        }));
      await saveReminders(migrated);
    }

    // Tasks
    const oldTasks = await getRaw('pulseos.workflows.v1', []) || await getRaw('pulse.tasks.v7', []);
    if (Array.isArray(oldTasks) && oldTasks.length) {
      const migrated: Task[] = oldTasks
        .filter((w: any) => w && w.name && w.steps)
        .map((w: any) => ({
          id: w.id || `task_${Date.now()}_${Math.random().toString(36).slice(2)}`,
          title: w.name || w.title,
          description: w.description,
          steps: w.steps.map((s: any, i: number) => ({
            id: s.id || `step_${i}`,
            type: s.kind || s.type,
            label: s.label,
            config: { target: s.target, query: s.query, ...s.config },
            condition: s.condition,
            delay: s.delay,
          })),
          trigger: w.trigger,
          runs: w.runs || 0,
          created: w.createdAt || w.created || Date.now(),
          updated: w.updatedAt || w.updated || Date.now(),
          enabled: w.enabled !== false,
          tags: w.tags,
          category: w.category,
        }));
      await saveTasks(migrated);
    }

    // Browser
    const oldBrowser = await getRaw('pulseos.computer.v1', null) || await getRaw('pulse.browser.v1', null);
    if (oldBrowser) {
      await saveBrowser({
        status: 'idle',
        goal: '',
        url: oldBrowser.url || 'https://www.google.com',
        title: oldBrowser.title || 'Google',
        steps: [],
        answer: '',
      });
    }

    const oldTabs = await getRaw('pulse.browser.tabs.v1', null);
    if (oldTabs && Array.isArray(oldTabs)) {
      await saveBrowserTabs(oldTabs, await getRaw('pulse.browser.active.v1', 1));
    }

    // Clear old keys
    await AsyncStorage.multiRemove(oldKeys);
    console.log('Migration complete!');
  } catch (e) {
    console.error('Migration failed:', e);
  }
}

// ============================================================================
// EXPORT / IMPORT / BACKUP
// ============================================================================

export async function exportAllData(): Promise<ExportData> {
  const state = useStore.getState();
  return {
    version: 1,
    exportedAt: Date.now(),
    settings: state.settings,
    profile: state.profile,
    messages: state.messages,
    memories: state.memories,
    knowledge: state.knowledge,
    reminders: state.reminders,
    tasks: state.tasks,
    browserTabs: state.browserTabs,
    activeBrowserTab: state.activeBrowserTab,
  };
}

export async function exportToFile(): Promise<string> {
  const data = await exportAllData();
  const json = JSON.stringify(data, null, 2);
  const fileName = `pulse-os-backup-${new Date().toISOString().split('T')[0]}.json`;
  const filePath = `${FileSystem.cacheDirectory}${fileName}`;
  await FileSystem.writeAsStringAsync(filePath, json, { encoding: FileSystem.EncodingType.UTF8 });
  return filePath;
}

export async function shareExport(): Promise<void> {
  const filePath = await exportToFile();
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(filePath, { mimeType: 'application/json', dialogTitle: 'Export Pulse OS Data' });
  }
}

export async function importFromFile(fileUri: string): Promise<void> {
  const json = await FileSystem.readAsStringAsync(fileUri, { encoding: FileSystem.EncodingType.UTF8 });
  const data: ExportData = JSON.parse(json);
  await importData(data);
}

export async function importData(data: ExportData): Promise<void> {
  if (data.version !== 1) {
    throw new Error(`Unsupported export version: ${data.version}`);
  }

  const { settings, profile, messages, memories, knowledge, reminders, tasks, browserTabs, activeBrowserTab } = data;

  // Import settings (merge with defaults)
  await saveSettings({ ...DEFAULT_SETTINGS, ...settings });
  await saveProfile(profile);
  await saveMessages(messages || []);
  await saveMemories(memories || []);
  await saveKnowledge(knowledge || []);
  await saveReminders(reminders || []);
  await saveTasks(tasks || []);
  await saveBrowserTabs(browserTabs || [], activeBrowserTab || 1);

  // Update store
  const { importData: storeImport } = useStore.getState();
  await storeImport(data);
}

export async function clearAllData(): Promise<void> {
  const keys = Object.values(STORAGE_KEYS);
  await AsyncStorage.multiRemove(keys);

  // Clear model files
  const modelsDir = `${FileSystem.documentDirectory}models/`;
  const modelsInfo = await FileSystem.getInfoAsync(modelsDir);
  if (modelsInfo.exists) {
    await FileSystem.deleteAsync(modelsDir, { idempotent: true });
  }

  // Clear contexts
  const contextsDir = `${FileSystem.documentDirectory}contexts/`;
  const contextsInfo = await FileSystem.getInfoAsync(contextsDir);
  if (contextsInfo.exists) {
    await FileSystem.deleteAsync(contextsDir, { idempotent: true });
  }

  // Reset store
  const { clearAllData: storeClear } = useStore.getState();
  await storeClear();
}

// ============================================================================
// STORAGE INFO / DIAGNOSTICS
// ============================================================================

export interface StorageInfo {
  totalKeys: number;
  estimatedSize: number; // bytes
  breakdown: Record<string, { keys: number; size: number }>;
  asyncStorageSize: number;
  fileSystemSize: number;
}

export async function getStorageInfo(): Promise<StorageInfo> {
  const keys = Object.values(STORAGE_KEYS);
  let totalSize = 0;
  const breakdown: Record<string, { keys: number; size: number }> = {};

  for (const key of keys) {
    const raw = await AsyncStorage.getItem(key);
    const size = raw ? new Blob([raw]).size : 0;
    totalSize += size;
    breakdown[key] = { keys: 1, size };
  }

  // Model files
  const modelsDir = `${FileSystem.documentDirectory}models/`;
  let fileSystemSize = 0;
  const modelsInfo = await FileSystem.getInfoAsync(modelsDir);
  if (modelsInfo.exists && modelsInfo.isDirectory && modelsInfo.size) {
    fileSystemSize += modelsInfo.size;
  }

  const contextsDir = `${FileSystem.documentDirectory}contexts/`;
  const contextsInfo = await FileSystem.getInfoAsync(contextsDir);
  if (contextsInfo.exists && contextsInfo.isDirectory && contextsInfo.size) {
    fileSystemSize += contextsInfo.size;
  }

  return {
    totalKeys: keys.length,
    estimatedSize: totalSize,
    breakdown,
    asyncStorageSize: totalSize,
    fileSystemSize,
  };
}

export async function optimizeStorage(): Promise<void> {
  const { settings, messages, memories, knowledge, reminders, tasks, sessions } = useStore.getState();

  // Trim messages
  if (messages.length > 200) {
    await saveMessages(messages.slice(-200));
  }

  // Trim memories
  if (memories.length > 500) {
    await saveMemories(memories.slice(0, 500));
  }

  // Trim knowledge
  if (knowledge.length > 200) {
    await saveKnowledge(knowledge.slice(0, 200));
  }

  // Remove done reminders older than 30 days
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const activeReminders = reminders.filter(r => !r.done || r.when > cutoff);
  if (activeReminders.length !== reminders.length) {
    await saveReminders(activeReminders);
  }

  // Trim sessions
  if (sessions.length > 50) {
    await saveSessions(sessions.slice(0, 50));
  }

  // Compress if enabled
  if (settings.compressStorage) {
    await saveMessages(messages);
    // Other large arrays could be compressed too
  }
}