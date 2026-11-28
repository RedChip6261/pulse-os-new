/**
 * Pulse OS — Unified State Store
 * Single Zustand store with modular slices, no prop drilling.
 * Fully local-first with optional cloud sync.
 */

import { create } from 'zustand';
import { persist, createJSONStorage, devtools } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { immer } from 'zustand/middleware/immer';
import {
  TabId,
  Settings,
  Message,
  Memory,
  KnowledgeItem,
  Reminder,
  Task,
  UserProfile,
  BrowserState,
  BrowserTab,
  BrowserStep,
  VoiceState,
  Attachment,
  Action,
  Source,
  Card,
  TaskStep,
  LLMState,
  LLMModel,
  Notification,
  ExportData,
  DEFAULT_SETTINGS,
  STORAGE_KEYS,
} from '@/types';

// ============================================================================
// INITIAL STATE
// ============================================================================

const initialBrowserState: BrowserState = {
  status: 'idle',
  goal: '',
  url: 'https://www.google.com',
  title: 'Google',
  steps: [],
  answer: '',
};

const initialBrowserTabs: BrowserTab[] = [
  { id: 1, title: 'Google', url: 'https://www.google.com', created: Date.now(), lastActive: Date.now() },
  { id: 2, title: 'Amazon', url: 'https://www.amazon.in', created: Date.now(), lastActive: Date.now() },
  { id: 3, title: 'YouTube', url: 'https://m.youtube.com', created: Date.now(), lastActive: Date.now() },
  { id: 4, title: 'GitHub', url: 'https://github.com', created: Date.now(), lastActive: Date.now() },
  { id: 5, title: 'Wikipedia', url: 'https://en.wikipedia.org', created: Date.now(), lastActive: Date.now() },
];

const initialVoiceState: VoiceState = {
  listening: false,
  speaking: false,
  owner: null,
  transcript: '',
  partialTranscript: '',
};

const initialLLMState: LLMState = {
  loaded: false,
  contextLength: 8192,
  nThreads: 4,
  nGpuLayers: 0,
  batchSize: 512,
  temperature: 0.4,
  topP: 0.95,
  topK: 40,
  repeatPenalty: 1.1,
  seed: -1,
  stopSequences: [],
};

// ============================================================================
// STORE SHAPE
// ============================================================================

interface PulseState {
  // ========================================================================
  // UI STATE
  // ========================================================================
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  previousTab: TabId | null;
  setPreviousTab: (tab: TabId | null) => void;

  // Modals/Sheets
  showSettings: boolean;
  setShowSettings: (v: boolean) => void;
  showAttach: boolean;
  setShowAttach: (v: boolean) => void;
  showModelManager: boolean;
  setShowModelManager: (v: boolean) => void;
  showExportImport: boolean;
  setShowExportImport: (v: boolean) => void;
  showOnboarding: boolean;
  setShowOnboarding: (v: boolean) => void;

  // ========================================================================
  // SETTINGS
  // ========================================================================
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  resetSettings: () => void;
  importSettings: (settings: Settings) => void;

  // ========================================================================
  // PROFILE
  // ========================================================================
  profile: UserProfile;
  updateProfile: (patch: Partial<UserProfile>) => void;

  // ========================================================================
  // CHAT
  // ========================================================================
  messages: Message[];
  addMessage: (msg: Message) => void;
  updateMessage: (id: string, patch: Partial<Message>) => void;
  deleteMessage: (id: string) => void;
  clearMessages: () => void;
  pendingAttachment: Attachment | null;
  setPendingAttachment: (att: Attachment | null | undefined) => void;
  replyingToMessageId: string | null;
  setReplyingToMessageId: (id: string | null) => void;

  // Chat sessions
  sessions: Array<{ id: string; title: string; messages: Message[]; created: number; updated: number }>;
  activeSessionId: string | null;
  createSession: (title?: string) => string;
  switchSession: (id: string) => void;
  deleteSession: (id: string) => void;
  renameSession: (id: string, title: string) => void;
  getSessionMessages: (id: string) => Message[];

  // ========================================================================
  // MEMORY (RAG)
  // ========================================================================
  memories: Memory[];
  addMemory: (mem: Memory) => void;
  updateMemory: (id: string, patch: Partial<Memory>) => void;
  deleteMemory: (id: string) => void;
  clearMemories: () => void;
  searchMemories: (query: string, limit?: number) => Memory[];
  addMemoryEmbedding: (id: string, embedding: number[]) => void;

  // ========================================================================
  // KNOWLEDGE BASE
  // ========================================================================
  knowledge: KnowledgeItem[];
  addKnowledge: (item: KnowledgeItem) => void;
  updateKnowledge: (id: string, patch: Partial<KnowledgeItem>) => void;
  deleteKnowledge: (id: string) => void;
  clearKnowledge: () => void;
  searchKnowledge: (query: string, limit?: number) => KnowledgeItem[];
  addKnowledgeEmbedding: (id: string, embedding: number[]) => void;
  importKnowledge: (items: KnowledgeItem[]) => void;

  // ========================================================================
  // REMINDERS
  // ========================================================================
  reminders: Reminder[];
  addReminder: (rem: Reminder) => void;
  updateReminder: (id: string, patch: Partial<Reminder>) => void;
  deleteReminder: (id: string) => void;
  clearReminders: () => void;
  getUpcomingReminders: (limit?: number) => Reminder[];
  getOverdueReminders: () => Reminder[];
  markReminderDone: (id: string) => void;
  snoozeReminder: (id: string, minutes: number) => void;

  // ========================================================================
  // TASKS / WORKFLOWS
  // ========================================================================
  tasks: Task[];
  addTask: (task: Task) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  clearTasks: () => void;
  incrementTaskRuns: (id: string) => void;
  duplicateTask: (id: string) => void;
  getTaskByTrigger: (trigger: string) => Task | undefined;
  searchTasks: (query: string) => Task[];

  // ========================================================================
  // BROWSER / COMPUTER USE
  // ========================================================================
  browser: BrowserState;
  setBrowserState: (patch: Partial<BrowserState>) => void;
  addBrowserStep: (step: Omit<BrowserStep, 'n'>) => void;
  clearBrowserSteps: () => void;
  setWebViewKey: (key: number) => void;

  browserTabs: BrowserTab[];
  activeBrowserTab: number;
  webViewKey: number;
  addBrowserTab: (tab: Omit<BrowserTab, 'id'>) => void;
  updateBrowserTab: (id: number, patch: Partial<BrowserTab>) => void;
  removeBrowserTab: (id: number) => void;
  setActiveBrowserTab: (id: number) => void;
  reorderBrowserTabs: (tabs: BrowserTab[]) => void;
  duplicateBrowserTab: (id: number) => void;
  pinBrowserTab: (id: number) => void;
  muteBrowserTab: (id: number) => void;

  // ========================================================================
  // VOICE
  // ========================================================================
  voice: VoiceState;
  setVoiceState: (patch: Partial<VoiceState>) => void;
  resetVoiceState: () => void;

  // ========================================================================
  // LOCAL LLM
  // ========================================================================
  llm: LLMState;
  setLLMState: (patch: Partial<LLMState>) => void;
  availableModels: LLMModel[];
  setAvailableModels: (models: LLMModel[]) => void;
  downloadedModels: LLMModel[];
  addDownloadedModel: (model: LLMModel) => void;
  removeDownloadedModel: (modelId: string) => void;
  setActiveModel: (modelId: string) => void;

  // ========================================================================
  // NOTIFICATIONS
  // ========================================================================
  notifications: Notification[];
  addNotification: (notification: Notification) => void;
  removeNotification: (id: string) => void;
  clearNotifications: () => void;

  // ========================================================================
  // SYSTEM
  // ========================================================================
  initialized: boolean;
  setInitialized: (v: boolean) => void;
  error: string | null;
  setError: (err: string | null) => void;
  loading: boolean;
  setLoading: (v: boolean) => void;

  // Online/Offline
  isOnline: boolean;
  setIsOnline: (v: boolean) => void;

  // ========================================================================
  // EXPORT / IMPORT
  // ========================================================================
  exportData: () => ExportData;
  importData: (data: ExportData) => Promise<void>;
  clearAllData: () => Promise<void>;
}

// ============================================================================
// HELPERS
// ============================================================================

const uid = () => `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

function searchItems<T extends { title?: string; text?: string; content?: string; tags?: string[] }>(
  items: T[],
  query: string,
  limit = 10
): T[] {
  const terms = query.toLowerCase()
    .replace(/[^a-z0-9\s]/gi, ' ')
    .split(/\s+/)
    .filter((w: string) => w.length >= 2);

  return items
    .map((item: T) => {
      const hay = `${item.title || ''} ${item.text || ''} ${item.content || ''} ${item.tags?.join(' ') || ''}`.toLowerCase();
      const score = terms.filter((t: string) => hay.includes(t)).length;
      return { item, score };
    })
    .filter((x: { item: T; score: number }) => x.score > 0)
    .sort((a: { score: number }, b: { score: number }) => b.score - a.score)
    .slice(0, limit)
    .map((x: { item: T }) => x.item);
}

// ============================================================================
// STORE CREATION
// ============================================================================

export const useStore = create<PulseState>()(
  devtools(
    persist(
      immer((set, get) => ({
        // ========================================================================
        // UI STATE
        // ========================================================================
        activeTab: 'home',
        setActiveTab: (tab) => set({ activeTab: tab, previousTab: get().activeTab }),
        previousTab: null,
        setPreviousTab: (tab) => set({ previousTab: tab }),

        showSettings: false,
        setShowSettings: (v) => set({ showSettings: v }),
        showAttach: false,
        setShowAttach: (v) => set({ showAttach: v }),
        showModelManager: false,
        setShowModelManager: (v) => set({ showModelManager: v }),
        showExportImport: false,
        setShowExportImport: (v) => set({ showExportImport: v }),
        showOnboarding: true,
        setShowOnboarding: (v) => set({ showOnboarding: v }),

        // ========================================================================
        // SETTINGS
        // ========================================================================
        settings: DEFAULT_SETTINGS,
        updateSettings: (patch) => set((s) => { Object.assign(s.settings, patch); }),
        resetSettings: () => set({ settings: DEFAULT_SETTINGS }),
        importSettings: (settings) => set({ settings }),

        // ========================================================================
        // PROFILE
        // ========================================================================
        profile: {
          name: '',
          email: '',
          phone: '',
          address: '',
          preferences: { units: 'metric', currency: 'INR', timezone: 'Asia/Kolkata' },
        },
        updateProfile: (patch) => set((s) => { Object.assign(s.profile, patch); }),

        // ========================================================================
        // CHAT
        // ========================================================================
        messages: [],
        addMessage: (msg) => set((s) => { s.messages.push(msg); }),
        updateMessage: (id, patch) => set((s) => {
          const idx = s.messages.findIndex(m => m.id === id);
          if (idx >= 0) Object.assign(s.messages[idx], patch);
        }),
        deleteMessage: (id) => set((s) => { s.messages = s.messages.filter(m => m.id !== id); }),
        clearMessages: () => set({ messages: [] }),
        pendingAttachment: null,
        setPendingAttachment: (att) => set({ pendingAttachment: att ?? null }),
        replyingToMessageId: null,
        setReplyingToMessageId: (id) => set({ replyingToMessageId: id }),

        // Sessions
        sessions: [],
        activeSessionId: null,
        createSession: (title?: string) => {
          const id = uid();
          const session = { id, title: title || `Chat ${new Date().toLocaleDateString()}`, messages: [], created: Date.now(), updated: Date.now() };
          set((s) => { s.sessions.unshift(session); s.activeSessionId = id; });
          return id;
        },
        switchSession: (id: string) => set((s) => {
          const session = s.sessions.find((sess: { id: string; messages: Message[] }) => sess.id === id);
          if (session) {
            s.activeSessionId = id;
            s.messages = [...session.messages];
          }
        }),
        deleteSession: (id: string) => set((s) => {
          s.sessions = s.sessions.filter((sess: { id: string }) => sess.id !== id);
          if (s.activeSessionId === id) {
            s.activeSessionId = s.sessions[0]?.id || null;
            s.messages = s.activeSessionId ? [...s.sessions.find((sess: { id: string; messages: Message[] }) => sess.id === s.activeSessionId)!.messages] : [];
          }
        }),
        renameSession: (id: string, title: string) => set((s) => {
          const session = s.sessions.find((sess: { id: string }) => sess.id === id);
          if (session) session.title = title;
        }),
        getSessionMessages: (id: string) => {
          const session = get().sessions.find((sess: { id: string; messages: Message[] }) => sess.id === id);
          return session?.messages || [];
        },

        // ========================================================================
        // MEMORY
        // ========================================================================
        memories: [],
        addMemory: (mem: Memory) => set((s) => { s.memories.unshift(mem); }),
        updateMemory: (id: string, patch: Partial<Memory>) => set((s) => {
          const idx = s.memories.findIndex(m => m.id === id);
          if (idx >= 0) Object.assign(s.memories[idx], patch);
        }),
        deleteMemory: (id: string) => set((s) => { s.memories = s.memories.filter(m => m.id !== id); }),
        clearMemories: () => set({ memories: [] }),
        searchMemories: (query: string, limit = 10) => searchItems(get().memories, query, limit),
        addMemoryEmbedding: (id: string, embedding: number[]) => set((s) => {
          const idx = s.memories.findIndex(m => m.id === id);
          if (idx >= 0) s.memories[idx].embedding = embedding;
        }),

        // ========================================================================
        // KNOWLEDGE
        // ========================================================================
        knowledge: [],
        addKnowledge: (item: KnowledgeItem) => set((s) => { s.knowledge.unshift(item); }),
        updateKnowledge: (id: string, patch: Partial<KnowledgeItem>) => set((s) => {
          const idx = s.knowledge.findIndex(k => k.id === id);
          if (idx >= 0) Object.assign(s.knowledge[idx], patch);
        }),
        deleteKnowledge: (id: string) => set((s) => { s.knowledge = s.knowledge.filter(k => k.id !== id); }),
        clearKnowledge: () => set({ knowledge: [] }),
        searchKnowledge: (query: string, limit = 10) => searchItems(get().knowledge, query, limit),
        addKnowledgeEmbedding: (id: string, embedding: number[]) => set((s) => {
          const idx = s.knowledge.findIndex(k => k.id === id);
          if (idx >= 0) s.knowledge[idx].embedding = embedding;
        }),
        importKnowledge: (items: KnowledgeItem[]) => set((s) => { s.knowledge.unshift(...items); }),

        // ========================================================================
        // REMINDERS
        // ========================================================================
        reminders: [],
        addReminder: (rem) => set((s) => {
          s.reminders.push(rem);
          s.reminders.sort((a, b) => a.when - b.when);
        }),
        updateReminder: (id: string, patch: Partial<Reminder>) => set((s) => {
          const idx = s.reminders.findIndex(r => r.id === id);
          if (idx >= 0) Object.assign(s.reminders[idx], patch);
        }),
        deleteReminder: (id: string) => set((s) => { s.reminders = s.reminders.filter(r => r.id !== id); }),
        clearReminders: () => set({ reminders: [] }),
        getUpcomingReminders: (limit = 10) => {
          const now = Date.now();
          return get().reminders
            .filter(r => !r.done && r.when > now)
            .slice(0, limit);
        },
        getOverdueReminders: () => {
          const now = Date.now();
          return get().reminders.filter(r => !r.done && r.when <= now);
        },
        markReminderDone: (id: string) => set((s) => {
          const idx = s.reminders.findIndex(r => r.id === id);
          if (idx >= 0) s.reminders[idx].done = true;
        }),
        snoozeReminder: (id: string, minutes: number) => set((s) => {
          const idx = s.reminders.findIndex(r => r.id === id);
          if (idx >= 0) s.reminders[idx].when = Date.now() + minutes * 60 * 1000;
        }),

        // ========================================================================
        // TASKS
        // ========================================================================
        tasks: [],
        addTask: (task: Task) => set((s) => { s.tasks.unshift(task); }),
        updateTask: (id: string, patch: Partial<Task>) => set((s) => {
          const idx = s.tasks.findIndex(t => t.id === id);
          if (idx >= 0) Object.assign(s.tasks[idx], patch);
        }),
        deleteTask: (id: string) => set((s) => { s.tasks = s.tasks.filter(t => t.id !== id); }),
        clearTasks: () => set({ tasks: [] }),
        incrementTaskRuns: (id: string) => set((s) => {
          const idx = s.tasks.findIndex(t => t.id === id);
          if (idx >= 0) s.tasks[idx].runs++;
        }),
        duplicateTask: (id: string) => set((s) => {
          const task = s.tasks.find(t => t.id === id);
          if (task) {
            const newTask = { ...task, id: uid(), title: `${task.title} (copy)`, runs: 0, created: Date.now() };
            s.tasks.unshift(newTask);
          }
        }),
        getTaskByTrigger: (trigger: string) => get().tasks.find(t => t.trigger.toLowerCase() === trigger.toLowerCase()),
        searchTasks: (query: string) => searchItems(get().tasks, query, 20),

        // ========================================================================
        // BROWSER
        // ========================================================================
        browser: initialBrowserState,
        setBrowserState: (patch: Partial<BrowserState>) => set((s) => { Object.assign(s.browser, patch); }),
        addBrowserStep: (step: Omit<BrowserStep, 'n'>) => set((s) => {
          s.browser.steps.push({ ...step, n: s.browser.steps.length + 1 });
        }),
        clearBrowserSteps: () => set((s) => { s.browser.steps = []; }),
        setWebViewKey: (key: number) => set({ webViewKey: key }),

        browserTabs: initialBrowserTabs,
        activeBrowserTab: 1,
        webViewKey: 0,
        addBrowserTab: (tab: Omit<BrowserTab, 'id'>) => set((s) => {
          const newTab = { ...tab, id: Date.now() };
          s.browserTabs.push(newTab);
          s.activeBrowserTab = newTab.id;
        }),
        updateBrowserTab: (id: number, patch: Partial<BrowserTab>) => set((s) => {
          const idx = s.browserTabs.findIndex(t => t.id === id);
          if (idx >= 0) Object.assign(s.browserTabs[idx], patch);
        }),
        removeBrowserTab: (id: number) => set((s) => {
          s.browserTabs = s.browserTabs.filter(t => t.id !== id);
          if (s.activeBrowserTab === id) {
            s.activeBrowserTab = s.browserTabs[0]?.id || 1;
          }
        }),
        setActiveBrowserTab: (id: number) => set({ activeBrowserTab: id }),
        reorderBrowserTabs: (tabs: BrowserTab[]) => set({ browserTabs: tabs }),
        duplicateBrowserTab: (id: number) => set((s) => {
          const tab = s.browserTabs.find(t => t.id === id);
          if (tab) {
            const newTab = { ...tab, id: Date.now(), title: `${tab.title} (copy)`, created: Date.now(), lastActive: Date.now() };
            const idx = s.browserTabs.findIndex(t => t.id === id);
            s.browserTabs.splice(idx + 1, 0, newTab);
            s.activeBrowserTab = newTab.id;
          }
        }),
        pinBrowserTab: (id: number) => set((s) => {
          const idx = s.browserTabs.findIndex((t: BrowserTab) => t.id === id);
          if (idx >= 0) s.browserTabs[idx].pinned = !s.browserTabs[idx].pinned;
        }),
        muteBrowserTab: (id: number) => set((s) => {
          const idx = s.browserTabs.findIndex((t: BrowserTab) => t.id === id);
          if (idx >= 0) s.browserTabs[idx].muted = !s.browserTabs[idx].muted;
        }),

        // ========================================================================
        // VOICE
        // ========================================================================
        voice: initialVoiceState,
        setVoiceState: (patch) => set((s) => { Object.assign(s.voice, patch); }),
        resetVoiceState: () => set({ voice: initialVoiceState }),

        // ========================================================================
        // LOCAL LLM
        // ========================================================================
        llm: initialLLMState,
        setLLMState: (patch) => set((s) => { Object.assign(s.llm, patch); }),
        availableModels: [],
        setAvailableModels: (models) => set({ availableModels: models }),
        downloadedModels: [],
        addDownloadedModel: (model) => set((s) => {
          if (!s.downloadedModels.find(m => m.id === model.id)) s.downloadedModels.push(model);
        }),
        removeDownloadedModel: (modelId) => set((s) => {
          s.downloadedModels = s.downloadedModels.filter(m => m.id !== modelId);
        }),
        setActiveModel: (modelId) => set((s) => {
          s.llm.modelId = modelId;
          const model = s.availableModels.find(m => m.id === modelId) || s.downloadedModels.find(m => m.id === modelId);
          if (model) s.llm.modelPath = model.huggingFaceRepo; // placeholder
        }),

        // ========================================================================
        // NOTIFICATIONS
        // ========================================================================
        notifications: [],
        addNotification: (notification: Notification) => set((s) => { s.notifications.unshift(notification); }),
        removeNotification: (id: string) => set((s) => { s.notifications = s.notifications.filter(n => n.id !== id); }),
        clearNotifications: () => set({ notifications: [] }),

        // ========================================================================
        // SYSTEM
        // ========================================================================
        initialized: false,
        setInitialized: (v: boolean) => set({ initialized: v }),
        error: null,
        setError: (err: string | null) => set({ error: err }),
        loading: false,
        setLoading: (v: boolean) => set({ loading: v }),

        isOnline: true,
        setIsOnline: (v: boolean) => set({ isOnline: v }),

        // ========================================================================
        // EXPORT / IMPORT
        // ========================================================================
        exportData: () => {
          const state = get();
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
        },
        importData: async (data: ExportData) => {
          set((s) => {
            s.settings = { ...DEFAULT_SETTINGS, ...data.settings };
            s.profile = data.profile;
            s.messages = data.messages || [];
            s.memories = data.memories || [];
            s.knowledge = data.knowledge || [];
            s.reminders = data.reminders || [];
            s.tasks = data.tasks || [];
            s.browserTabs = data.browserTabs || initialBrowserTabs;
            s.activeBrowserTab = data.activeBrowserTab || 1;
          });
        },
        clearAllData: async () => {
          await AsyncStorage.clear();
          set({
            messages: [],
            memories: [],
            knowledge: [],
            reminders: [],
            tasks: [],
            sessions: [],
            activeSessionId: null,
            browserTabs: initialBrowserTabs,
            activeBrowserTab: 1,
            browser: initialBrowserState,
            notifications: [],
            downloadedModels: [],
            llm: initialLLMState,
          });
        },
      })),
      {
        name: 'pulse-store',
        storage: createJSONStorage(() => AsyncStorage),
        partialize: (state) => ({
          settings: state.settings,
          profile: state.profile,
          messages: state.messages.slice(-200),
          memories: state.memories.slice(0, 500),
          knowledge: state.knowledge.slice(0, 200),
          reminders: state.reminders,
          tasks: state.tasks,
          sessions: state.sessions.slice(0, 50),
          activeSessionId: state.activeSessionId,
          browserTabs: state.browserTabs,
          activeBrowserTab: state.activeBrowserTab,
          downloadedModels: state.downloadedModels,
          llm: { ...state.llm, loaded: false }, // Don't persist loaded state
          notifications: state.notifications.slice(0, 100),
          voice: { ...state.voice, listening: false, speaking: false, owner: null, transcript: '', partialTranscript: '' },
        }),
        version: 1,
        migrate: (persisted: any, version: number) => {
          if (version < 1) {
            return {
              ...persisted,
              settings: { ...DEFAULT_SETTINGS, ...persisted.settings },
            };
          }
          return persisted;
        },
      }
    ),
    { name: 'PulseStore' }
  )
);

// ============================================================================
// SELECTORS (for performance)
// ============================================================================

export const selectors = {
  activeTab: () => useStore.getState().activeTab,
  settings: () => useStore.getState().settings,
  profile: () => useStore.getState().profile,
  messages: () => useStore.getState().messages,
  memories: () => useStore.getState().memories,
  knowledge: () => useStore.getState().knowledge,
  reminders: () => useStore.getState().reminders,
  tasks: () => useStore.getState().tasks,
  browser: () => useStore.getState().browser,
  browserTabs: () => useStore.getState().browserTabs,
  activeBrowserTab: () => useStore.getState().activeBrowserTab,
  voice: () => useStore.getState().voice,
  llm: () => useStore.getState().llm,
  initialized: () => useStore.getState().initialized,
  pendingAttachment: () => useStore.getState().pendingAttachment,
  error: () => useStore.getState().error,
  isOnline: () => useStore.getState().isOnline,
  showOnboarding: () => useStore.getState().showOnboarding,
};

// Hook versions for reactive components
export const useActiveTab = () => useStore((s) => s.activeTab);
export const useSettings = () => useStore((s) => s.settings);
export const useProfile = () => useStore((s) => s.profile);
export const useMessages = () => useStore((s) => s.messages);
export const useMemories = () => useStore((s) => s.memories);
export const useKnowledge = () => useStore((s) => s.knowledge);
export const useReminders = () => useStore((s) => s.reminders);
export const useTasks = () => useStore((s) => s.tasks);
export const useBrowser = () => useStore((s) => s.browser);
export const useBrowserTabs = () => useStore((s) => s.browserTabs);
export const useActiveBrowserTab = () => useStore((s) => s.activeBrowserTab);
export const useWebViewKey = () => useStore((s) => s.webViewKey);
export const useVoice = () => useStore((s) => s.voice);
export const useLLM = () => useStore((s) => s.llm);
export const useInitialized = () => useStore((s) => s.initialized);
export const usePendingAttachment = () => useStore((s) => s.pendingAttachment);
export const useError = () => useStore((s) => s.error);
export const useIsOnline = () => useStore((s) => s.isOnline);
export const useShowOnboarding = () => useStore((s) => s.showOnboarding);
export const useDownloadedModels = () => useStore((s) => s.downloadedModels);
export const useAvailableModels = () => useStore((s) => s.availableModels);
export const useSessions = () => useStore((s) => s.sessions);
export const useActiveSessionId = () => useStore((s) => s.activeSessionId);
export const useNotifications = () => useStore((s) => s.notifications);