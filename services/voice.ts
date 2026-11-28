/**
 * Pulse OS — Voice Service
 * Single-owner microphone policy, streaming STT, natural TTS.
 * Supports: Expo Speech Recognition, Android STT, Vosk (offline), Whisper.cpp (local)
 */

import { Platform, PermissionsAndroid } from 'react-native';
import * as Speech from 'expo-speech';
import * as SpeechRecognition from 'expo-speech-recognition';
import * as Haptics from 'expo-haptics';
import * as FileSystem from 'expo-file-system';
import { useStore } from '@/store';
import type { VoiceLang, VoiceState, MicCheck, TTSOptions, STTOptions, VoiceOwner } from '@/types';

// ============================================================================
// MICROPHONE OWNERSHIP (Single-owner policy)
// ============================================================================

let currentOwner: VoiceOwner = null;

export function getVoiceOwner(): VoiceOwner {
  return currentOwner;
}

export function claimMic(owner: VoiceOwner): boolean {
  if (currentOwner && currentOwner !== owner) return false;
  currentOwner = owner;
  return true;
}

export function releaseMic(owner: VoiceOwner): void {
  if (currentOwner === owner) {
    currentOwner = null;
  }
}

// ============================================================================
// PERMISSIONS & AVAILABILITY
// ============================================================================

export async function ensureMic(): Promise<MicCheck> {
  try {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
      if (!granted) {
        const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, {
          title: 'Microphone Permission',
          message: 'Pulse OS needs microphone access for voice commands.',
          buttonPositive: 'Allow',
          buttonNegative: 'Deny',
        });
        if (res === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
          return { ok: false, reason: 'blocked', message: 'Mic permission blocked. Enable in Settings.' };
        }
        if (res !== PermissionsAndroid.RESULTS.GRANTED) {
          return { ok: false, reason: 'permission', message: 'Microphone permission required.' };
        }
      }
    }

    // Check speech recognition availability
    const available = await SpeechRecognition.isRecognitionAvailable();
    if (!available) {
      return { ok: false, reason: 'unavailable', message: 'Speech recognition not available. Install Google Speech Services.' };
    }

    const perm = await SpeechRecognition.getPermissionsAsync();
    if (perm.granted) return { ok: true };
    if (!perm.canAskAgain) return { ok: false, reason: 'blocked', message: 'Permission blocked. Enable in Settings.' };

    const req = await SpeechRecognition.requestPermissionsAsync();
    return req.granted ? { ok: true } : { ok: false, reason: 'permission', message: 'Permission denied.' };
  } catch (e: any) {
    return { ok: false, reason: 'unknown', message: e?.message || 'Speech recognition failed.' };
  }
}

// ============================================================================
// LANGUAGE MAPPING
// ============================================================================

function recognitionLang(mode: VoiceLang): string {
  switch (mode) {
    case 'te-IN': return 'te-IN';
    case 'hi-IN': return 'hi-IN';
    case 'en-IN': return 'en-IN';
    case 'auto':
    default:
      return 'en-IN'; // Default, will auto-detect
  }
}

function ttsLang(text: string, mode: VoiceLang): string {
  if (mode === 'te-IN') return 'te-IN';
  if (mode === 'hi-IN') return 'hi-IN';
  if (mode === 'en-IN') return 'en-IN';
  // Auto-detect from text
  if (/[ఀ-౿]/.test(text)) return 'te-IN'; // Telugu
  if (/[अ-ह]/.test(text)) return 'hi-IN'; // Hindi/Devanagari
  return 'en-IN';
}

// ============================================================================
// SPEECH RECOGNITION (STT)
// ============================================================================

type STTListener = {
  result: any;
  error: any;
  end: any;
};

const listeners: Record<VoiceOwner, STTListener | null> = {
  chat: null,
  voice: null,
  browser: null,
};

export function startListening(
  owner: VoiceOwner,
  mode: VoiceLang,
  onResult: (transcript: string, isFinal: boolean, confidence: number) => void,
  onError: (error: string) => void,
  onEnd: () => void,
  options: { silenceMs?: number; continuous?: boolean; interimResults?: boolean } = {}
): void {
  if (!claimMic(owner)) {
    onError('Mic busy by another owner');
    return;
  }

  // Stop any ongoing TTS before listening
  Speech.stop();

  const lang = recognitionLang(mode);
  const silenceMs = options.silenceMs ?? 1500;
  const continuous = options.continuous ?? false;
  const interimResults = options.interimResults ?? true;

  SpeechRecognition.start({
    lang,
    interimResults,
    continuous,
    maxAlternatives: 1,
    addsPunctuation: true,
    androidIntentOptions: {
      EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: silenceMs,
      EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: silenceMs,
      EXTRA_LANGUAGE_MODEL: 'free_form',
      EXTRA_PARTIAL_RESULTS: interimResults,
    },
  });

  const resultListener = SpeechRecognition.addListener('result', (e: any) => {
    if (getVoiceOwner() !== owner) return;
    const transcript = e.results?.[0]?.transcript || '';
    const isFinal = e.isFinal ?? false;
    const confidence = e.results?.[0]?.confidence ?? 0;
    onResult(transcript, isFinal, confidence);
  });

  const errorListener = SpeechRecognition.addListener('error', (e: any) => {
    if (getVoiceOwner() !== owner) return;
    const error = e.error || e.message || 'Speech error';
    // Filter out common non-errors
    if (error === 'no-speech' || error === 'aborted') return;
    onError(error);
  });

  const endListener = SpeechRecognition.addListener('end', () => {
    if (getVoiceOwner() !== owner) return;
    onEnd();
  });

  listeners[owner] = { result: resultListener, error: errorListener, end: endListener };
}

export function stopListening(owner: VoiceOwner, abort = true): void {
  try {
    if (abort) {
      SpeechRecognition.abort();
    } else {
      SpeechRecognition.stop();
    }
  } catch {}

  const ownerListeners = listeners[owner];
  if (ownerListeners) {
    ownerListeners.result?.remove();
    ownerListeners.error?.remove();
    ownerListeners.end?.remove();
    listeners[owner] = null;
  }

  releaseMic(owner);
}

export function isListening(owner: VoiceOwner): boolean {
  return getVoiceOwner() === owner;
}

// ============================================================================
// TEXT-TO-SPEECH (TTS)
// ============================================================================

const TTS_QUEUE: Array<{ text: string; options: TTSOptions; resolve: (v: void) => void }> = [];
let ttsPlaying = false;
let currentUtteranceId: string | null = null;

function cleanForSpeech(text: string): string {
  return text
    .replace(/\n?\s*ACTIONS:[\s\S]*$/, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[*_#>`|]/g, '')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function speak(
  text: string,
  mode: VoiceLang,
  callbacks?: { onDone?: () => void; onStopped?: () => void; onError?: (error: string) => void },
  speed = 1.05,
  pitch = 1.0,
  volume = 1.0
): void {
  const clean = cleanForSpeech(text);
  if (!clean) {
    callbacks?.onDone?.();
    return;
  }

  const settings = useStore.getState().settings;
  const lang = ttsLang(clean, mode);

  // Queue if already speaking
  if (ttsPlaying) {
    return new Promise<void>((resolve) => {
      TTS_QUEUE.push({ text: clean, options: { language: lang, rate: speed, pitch, volume, ...callbacks }, resolve });
    });
  }

  playTTS(clean, { language: lang, rate: speed, pitch, volume, ...callbacks });
}

function playTTS(text: string, options: TTSOptions): void {
  ttsPlaying = true;
  currentUtteranceId = options.utteranceId || `utt_${Date.now()}`;

  Speech.speak(text.slice(0, 3900), {
    language: options.language,
    rate: Platform.OS === 'android' ? options.rate : 1.0,
    pitch: options.pitch,
    volume: options.volume,
    onDone: () => {
      ttsPlaying = false;
      currentUtteranceId = null;
      options.onDone?.();
      processQueue();
    },
    onStopped: () => {
      ttsPlaying = false;
      currentUtteranceId = null;
      options.onStopped?.();
      processQueue();
    },
    onError: (error: string) => {
      ttsPlaying = false;
      currentUtteranceId = null;
      options.onError?.(error);
      processQueue();
    },
  });
}

function processQueue(): void {
  if (TTS_QUEUE.length > 0 && !ttsPlaying) {
    const next = TTS_QUEUE.shift()!;
    playTTS(next.text, next.options);
  }
}

export function stopSpeaking(): void {
  Speech.stop().catch(() => {});
  ttsPlaying = false;
  currentUtteranceId = null;
  TTS_QUEUE.length = 0;
}

export function pauseSpeaking(): void {
  Speech.pause().catch(() => {});
}

export function resumeSpeaking(): void {
  Speech.resume().catch(() => {});
}

export function isSpeaking(): boolean {
  return ttsPlaying;
}

export function getCurrentUtteranceId(): string | null {
  return currentUtteranceId;
}

// ============================================================================
// HAPTICS
// ============================================================================

export async function haptic(type: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' = 'light'): Promise<void> {
  const { haptics } = useStore.getState().settings;
  if (!haptics) return;

  try {
    switch (type) {
      case 'light': await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); break;
      case 'medium': await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); break;
      case 'heavy': await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy); break;
      case 'success': await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); break;
      case 'warning': await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); break;
      case 'error': await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); break;
    }
  } catch {}
}

// ============================================================================
// WAKE WORD DETECTION (Placeholder for future Porcupine/PicoVoice integration)
// ============================================================================

export interface WakeWordEngine {
  start(): Promise<void>;
  stop(): void;
  onWakeWord: (detected: boolean) => void;
  isRunning: boolean;
}

let wakeWordEngine: WakeWordEngine | null = null;

export async function initializeWakeWord(wakeWord: string): Promise<boolean> {
  // TODO: Integrate Porcupine or PicoVoice for offline wake word
  // For now, return false (not available)
  console.log('Wake word detection not yet implemented:', wakeWord);
  return false;
}

export function startWakeWord(): void {
  wakeWordEngine?.start();
}

export function stopWakeWord(): void {
  wakeWordEngine?.stop();
}

export function isWakeWordRunning(): boolean {
  return wakeWordEngine?.isRunning ?? false;
}

// ============================================================================
// OFFLINE STT (Vosk / Whisper.cpp) - Future integration
// ============================================================================

export interface OfflineSTTEngine {
  initialize(modelPath: string): Promise<boolean>;
  transcribe(audioUri: string): Promise<{ text: string; confidence: number }>;
  streamTranscribe(audioChunks: AsyncIterable<Uint8Array>): AsyncIterable<{ text: string; isFinal: boolean }>;
  release(): void;
}

let offlineSTT: OfflineSTTEngine | null = null;

export async function initializeOfflineSTT(modelPath: string): Promise<boolean> {
  // TODO: Integrate Vosk or Whisper.cpp for fully offline STT
  console.log('Offline STT not yet implemented:', modelPath);
  return false;
}

export async function transcribeOffline(audioUri: string): Promise<{ text: string; confidence: number } | null> {
  if (!offlineSTT) return null;
  return offlineSTT.transcribe(audioUri);
}

// ============================================================================
// VOICE COMMANDS (Quick actions without full LLM)
// ============================================================================

export interface VoiceCommand {
  patterns: RegExp[];
  action: (match: RegExpMatchArray, transcript: string) => Promise<void>;
  description: string;
}

export const VOICE_COMMANDS: VoiceCommand[] = [
  {
    patterns: [/^(?:what time|current time|time now|what'?s the time)\b/i],
    description: 'Tell current time',
    action: async () => {
      const fmt = new Date().toLocaleString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
      speak(`It's ${fmt} IST.`, 'auto');
    },
  },
  {
    patterns: [/^(?:stop|halt|cancel|quit|exit)\b/i],
    description: 'Stop current action',
    action: async () => {
      stopSpeaking();
      stopListening('voice', true);
      stopListening('chat', true);
      stopListening('browser', true);
      const { setVoiceState, setBrowserState } = useStore.getState();
      setVoiceState({ listening: false, speaking: false, owner: null, transcript: '', partialTranscript: '' });
      setBrowserState({ status: 'idle' });
    },
  },
  {
    patterns: [/^(?:repeat|say again|say that again)\b/i],
    description: 'Repeat last response',
    action: async () => {
      const { messages } = useStore.getState();
      const lastBotMsg = [...messages].reverse().find(m => m.role === 'assistant');
      if (lastBotMsg) {
        speak(lastBotMsg.text, 'auto');
      }
    },
  },
  {
    patterns: [/^(?:louder|volume up|turn up)\b/i],
    description: 'Increase volume',
    action: async () => {
      const { updateSettings } = useStore.getState();
      const current = useStore.getState().settings.voiceVolume;
      updateSettings({ voiceVolume: Math.min(1, current + 0.1) });
      speak('Volume increased', 'auto');
    },
  },
  {
    patterns: [/^(?:quieter|volume down|turn down)\b/i],
    description: 'Decrease volume',
    action: async () => {
      const { updateSettings } = useStore.getState();
      const current = useStore.getState().settings.voiceVolume;
      updateSettings({ voiceVolume: Math.max(0.1, current - 0.1) });
      speak('Volume decreased', 'auto');
    },
  },
  {
    patterns: [/^(?:faster|speed up|talk faster)\b/i],
    description: 'Increase speech speed',
    action: async () => {
      const { updateSettings } = useStore.getState();
      const current = useStore.getState().settings.voiceSpeed;
      updateSettings({ voiceSpeed: Math.min(2, current + 0.1) });
      speak('Speed increased', 'auto');
    },
  },
  {
    patterns: [/^(?:slower|slow down|talk slower)\b/i],
    description: 'Decrease speech speed',
    action: async () => {
      const { updateSettings } = useStore.getState();
      const current = useStore.getState().settings.voiceSpeed;
      updateSettings({ voiceSpeed: Math.max(0.5, current - 0.1) });
      speak('Speed decreased', 'auto');
    },
  },
];

export async function processVoiceCommand(transcript: string): Promise<boolean> {
  const lower = transcript.toLowerCase().trim();
  for (const cmd of VOICE_COMMANDS) {
    for (const pattern of cmd.patterns) {
      const match = lower.match(pattern);
      if (match) {
        await cmd.action(match, transcript);
        return true;
      }
    }
  }
  return false;
}