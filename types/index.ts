/**
 * Pulse OS — Unified Type Definitions
 * Fully local-first, offline-capable AI assistant.
 * Zero external API dependencies.
 */

// ============================================================================
// CORE APP STATE
// ============================================================================

export type TabId = 'home' | 'chat' | 'voice' | 'browser' | 'settings';
export type AgentMode = 'local' | 'cloud'; // cloud = optional, for when user adds their own key
export type VoiceLang = 'auto' | 'en-IN' | 'te-IN' | 'hi-IN';
export type ThemeMode = 'dark' | 'light' | 'system';

// ============================================================================
// USER PROFILE
// ============================================================================

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  address: string;
  avatar?: string; // base64 or uri
  preferences: {
    units: 'metric' | 'imperial';
    currency: string;
    timezone: string;
  };
}

// ============================================================================
// CHAT SYSTEM
// ============================================================================

export interface Attachment {
  id: string;
  type: 'image' | 'file' | 'audio';
  name: string;
  mime: string;
  size: number;
  uri: string;
  data?: string; // base64 for images, text for files
  width?: number;
  height?: number;
  duration?: number; // for audio
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  ts: number;
  attachment?: Attachment;
  actions?: Action[];
  sources?: Source[];
  card?: Card;
  streaming?: boolean;
  metadata?: {
    model?: string;
    tokens?: number;
    latency?: number;
    local?: boolean;
  };
}

export interface Action {
  type: 'open' | 'maps' | 'call' | 'msg' | 'email' | 'remind' | 'web' | 'setting' | 'browser' | 'copy' | 'share';
  label: string;
  payload: Record<string, any>;
  icon?: string;
}

export interface Source {
  title: string;
  url: string;
  snippet?: string;
}

export interface Card {
  type: 'reminder' | 'confirm' | 'result' | 'weather' | 'calculation' | 'definition' | 'translation' | 'code' | 'task';
  data: any;
  status?: 'pending' | 'set' | 'done' | 'error';
}

// ============================================================================
// MEMORY & KNOWLEDGE (RAG)
// ============================================================================

export interface Memory {
  id: string;
  text: string;
  tags: string[];
  source: 'auto' | 'manual' | 'voice' | 'import';
  confidence: number; // 0-1
  created: number;
  updated: number;
  embedding?: number[]; // for vector search
}

export interface KnowledgeItem {
  id: string;
  title: string;
  content: string;
  tags: string[];
  source: 'note' | 'doc' | 'web' | 'screen' | 'import';
  created: number;
  updated: number;
  embedding?: number[];
  metadata?: {
    url?: string;
    author?: string;
    length?: number;
  };
}

// ============================================================================
// REMINDERS & TASKS / WORKFLOWS
// ============================================================================

export interface Reminder {
  id: string;
  title: string;
  description?: string;
  when: number;
  repeat: 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly' | 'custom';
  repeatConfig?: {
    daysOfWeek?: number[]; // 0-6
    dayOfMonth?: number;
    interval?: number;
  };
  created: number;
  done: boolean;
  dismissed?: boolean;
  sound?: string;
  vibration?: boolean;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  tags?: string[];
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  steps: TaskStep[];
  trigger: string; // voice command to activate
  runs: number;
  created: number;
  updated: number;
  enabled: boolean;
  tags?: string[];
  category?: string;
}

export interface TaskStep {
  id: string;
  type: 'open' | 'search' | 'remind' | 'remember' | 'speak' | 'wait' | 'command' | 'notify' | 'calculate' | 'translate' | 'define' | 'weather' | 'browser' | 'script';
  label: string;
  config: Record<string, any>;
  condition?: string; // optional JS expression
  delay?: number; // ms before next step
}

// ============================================================================
// SETTINGS
// ============================================================================

export interface Settings {
  // AI
  apiKey: string; // optional, user-provided
  model: string;
  agentMode: AgentMode;
  temperature: number;
  maxTokens: number;
  systemPrompt: string;

  // Voice
  voiceOn: boolean;
  voiceLang: VoiceLang;
  voiceSpeed: number;
  voicePitch: number;
  voiceVolume: number;
  wakeWord: string;
  wakeWordEnabled: boolean;
  continuousListening: boolean;
  silenceThreshold: number;

  // Features
  webSearch: 'auto' | 'on' | 'off';
  memoryAuto: boolean;
  knowledgeEnabled: boolean;
  haptics: boolean;
  autoSaveChats: boolean;
  compressStorage: boolean;

  // Browser
  browserMode: 'local' | 'cloud';
  browserUserAgent: string;
  blockAds: boolean;
  blockTrackers: boolean;
  javaScriptEnabled: boolean;

  // System
  autoUpdates: boolean;
  theme: ThemeMode;
  language: string;
  version: number;
  firstRun: boolean;
  onboardingComplete: boolean;

  // Privacy
  analyticsEnabled: boolean;
  crashReporting: boolean;
  localOnlyMode: boolean; // hard disable all network
}

export const DEFAULT_SETTINGS: Settings = {
  apiKey: '',
  model: 'local',
  agentMode: 'local',
  temperature: 0.4,
  maxTokens: 2048,
  systemPrompt: 'You are Pulse, a helpful, concise, privacy-first AI assistant running entirely on-device. Be direct, use 1-3 sentences. No fluff.',

  voiceOn: true,
  voiceLang: 'auto',
  voiceSpeed: 1.05,
  voicePitch: 1.0,
  voiceVolume: 1.0,
  wakeWord: 'hey pulse',
  wakeWordEnabled: false, // requires background service
  continuousListening: false,
  silenceThreshold: 1200,

  webSearch: 'auto',
  memoryAuto: true,
  knowledgeEnabled: true,
  haptics: true,
  autoSaveChats: true,
  compressStorage: true,

  browserMode: 'local',
  browserUserAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 PulseOS/1.0',
  blockAds: true,
  blockTrackers: true,
  javaScriptEnabled: true,

  autoUpdates: true,
  theme: 'dark',
  language: 'en-IN',
  version: 1,
  firstRun: true,
  onboardingComplete: false,

  analyticsEnabled: false,
  crashReporting: false,
  localOnlyMode: false,
};

// ============================================================================
// BROWSER / COMPUTER USE
// ============================================================================

export type BrowserMode = 'local' | 'cloud';

export interface BrowserTab {
  id: number;
  title: string;
  url: string;
  favicon?: string;
  loading?: boolean;
  canGoBack?: boolean;
  canGoForward?: boolean;
  scrollPosition?: number;
  created: number;
  lastActive: number;
  pinned?: boolean;
  muted?: boolean;
}

export interface BrowserState {
  status: 'idle' | 'running' | 'waiting' | 'done' | 'error' | 'paused';
  goal: string;
  url: string;
  title: string;
  steps: BrowserStep[];
  answer: string;
  question?: string;
  error?: string;
  screenshot?: string; // base64
  domSnapshot?: string;
}

export interface BrowserStep {
  n: number;
  action: string;
  detail: string;
  ts: number;
  success: boolean;
  duration?: number;
  selector?: string;
  value?: string;
}

export interface BrowserAction {
  type: 'navigate' | 'click' | 'type' | 'scroll' | 'wait' | 'extract' | 'screenshot' | 'script' | 'back' | 'forward' | 'reload';
  selector?: string;
  value?: string;
  url?: string;
  xpath?: string;
  text?: string;
  duration?: number;
  script?: string;
}

// ============================================================================
// VOICE
// ============================================================================

export type VoiceOwner = 'chat' | 'voice' | 'browser' | null;

export interface VoiceState {
  listening: boolean;
  speaking: boolean;
  owner: VoiceOwner;
  transcript: string;
  partialTranscript: string;
  error?: string;
  confidence?: number;
  language?: string;
  volume?: number;
}

export interface MicCheck {
  ok: boolean;
  reason?: 'permission' | 'blocked' | 'unavailable' | 'hardware' | 'unknown';
  message?: string;
}

export interface TTSOptions {
  language: string;
  rate: number;
  pitch: number;
  volume: number;
  onDone?: () => void;
  onStopped?: () => void;
  onError?: (error: string) => void;
  utteranceId?: string;
}

export interface STTOptions {
  language: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  addsPunctuation: boolean;
  silenceMs: number;
  onResult: (transcript: string, isFinal: boolean, confidence: number) => void;
  onError: (error: string) => void;
  onEnd: () => void;
}

// ============================================================================
// LOCAL LLM (GGUF / llama.cpp)
// ============================================================================

export interface LLMModel {
  id: string;
  name: string;
  description: string;
  size: string; // e.g., "1.2 GB"
  sizeBytes: number;
  quantization: string; // e.g., "Q4_K_M"
  architecture: string; // e.g., "llama", "gemma", "qwen", "phi"
  contextLength: number; // e.g., 4096, 8192, 32768
  parameters: string; // e.g., "7B", "3B", "1.5B"
  license: string;
  huggingFaceRepo: string;
  huggingFaceFile: string;
  downloadUrl: string;
  sha256?: string;
  recommended: boolean;
  minRam: number; // GB
  supportsToolUse: boolean;
  supportsVision: boolean;
  languages: string[];
  tags: string[];
}

export interface LLMState {
  loaded: boolean;
  modelId?: string;
  modelPath?: string;
  contextLength: number;
  nThreads: number;
  nGpuLayers: number;
  batchSize: number;
  temperature: number;
  topP: number;
  topK: number;
  repeatPenalty: number;
  seed: number;
  grammar?: string;
  stopSequences: string[];
  // Runtime stats
  tokensPerSecond?: number;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  loadTime?: number;
  memoryUsage?: number;
  error?: string;
}

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  toolCalls?: ToolCall[];
  toolCallId?: string;
  name?: string;
}

export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface LLMCompletionOptions {
  messages: LLMMessage[];
  temperature?: number;
  topP?: number;
  topK?: number;
  maxTokens?: number;
  stop?: string[];
  stream?: boolean;
  grammar?: string;
  tools?: ToolDefinition[];
  toolChoice?: 'auto' | 'none' | 'required' | { type: 'function'; function: { name: string } };
  onToken?: (token: string) => void;
  onDone?: (completion: LLMCompletion) => void;
  onError?: (error: Error) => void;
  signal?: AbortSignal;
}

export interface LLMCompletion {
  id: string;
  choices: Array<{
    index: number;
    message: LLMMessage;
    finishReason: string;
  }>;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  model: string;
  created: number;
}

export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: {
      type: 'object';
      properties: Record<string, any>;
      required: string[];
    };
  };
}

// ============================================================================
// NOTIFICATIONS
// ============================================================================

export interface Notification {
  id: string;
  title: string;
  body: string;
  data?: Record<string, any>;
  trigger?: {
    type: 'time' | 'interval' | 'location' | 'push';
    timestamp?: number;
    interval?: number;
    repeats?: boolean;
  };
  categoryId?: string;
  sound?: string;
  badge?: number;
  priority?: 'min' | 'low' | 'default' | 'high' | 'max';
  channelId?: string;
  sticky?: boolean;
  autoCancel?: boolean;
  color?: string;
  icon?: string;
  largeIcon?: string;
  actions?: NotificationAction[];
}

export interface NotificationAction {
  id: string;
  title: string;
  icon?: string;
  foreground?: boolean;
  destructive?: boolean;
  authenticationRequired?: boolean;
}

// ============================================================================
// STORAGE KEYS
// ============================================================================

export const STORAGE_KEYS = {
  SETTINGS: 'pulse.settings.v1',
  MESSAGES: 'pulse.messages.v1',
  MEMORY: 'pulse.memory.v1',
  KNOWLEDGE: 'pulse.knowledge.v1',
  REMINDERS: 'pulse.reminders.v1',
  TASKS: 'pulse.tasks.v1',
  PROFILE: 'pulse.profile.v1',
  BROWSER: 'pulse.browser.v1',
  BROWSER_TABS: 'pulse.browser.tabs.v1',
  BROWSER_ACTIVE: 'pulse.browser.active.v1',
  LLM_STATE: 'pulse.llm.v1',
  LLM_MODELS: 'pulse.llm.models.v1',
  NOTIFICATIONS: 'pulse.notifications.v1',
  ANALYTICS: 'pulse.analytics.v1',
  SESSIONS: 'pulse.sessions.v1',
  ONBOARDING: 'pulse.onboarding.v1',
} as const;

// ============================================================================
// EXPORT / IMPORT
// ============================================================================

export interface ExportData {
  version: number;
  exportedAt: number;
  settings: Settings;
  profile: UserProfile;
  messages: Message[];
  memories: Memory[];
  knowledge: KnowledgeItem[];
  reminders: Reminder[];
  tasks: Task[];
  browserTabs: BrowserTab[];
  activeBrowserTab: number;
}

// ============================================================================
// SYSTEM INFO
// ============================================================================

export interface SystemInfo {
  platform: 'android' | 'ios' | 'web';
  osVersion: string;
  deviceName: string;
  deviceModel: string;
  totalMemory: number; // MB
  availableMemory: number; // MB
  storageTotal: number; // MB
  storageFree: number; // MB
  cpuCores: number;
  cpuArchitecture: string;
  gpuVendor?: string;
  gpuRenderer?: string;
  expoVersion: string;
  reactNativeVersion: string;
  appVersion: string;
  buildNumber: string;
}

export interface PerformanceMetrics {
  fps: number;
  frameTime: number;
  jsHeapUsed: number;
  jsHeapTotal: number;
  nativeHeapUsed: number;
  nativeHeapTotal: number;
  batteryLevel?: number;
  isCharging?: boolean;
  thermalState?: 'nominal' | 'fair' | 'serious' | 'critical';
}