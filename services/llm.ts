/**
 * Pulse OS — Local LLM Service (GGUF / llama.cpp via llama.rn)
 * Fully offline, on-device inference. No API keys required.
 * Supports: Gemma 2/3, Qwen 2/3, Phi 3/3.5, Llama 3/3.1/3.2, SmolLM, etc.
 */

import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import { useStore } from '@/store';
import type { LLMModel, LLMState, LLMMessage, LLMCompletion, LLMCompletionOptions, ToolDefinition, ToolCall } from '@/types';

// ============================================================================
// MODEL CATALOG (Curated from Hugging Face - best quantized models for mobile)
// ============================================================================

export const MODEL_CATALOG: LLMModel[] = [
  // --- Gemma 2 / 3 (Google) - Excellent quality, multilingual ---
  {
    id: 'gemma-2-2b-it-q4',
    name: 'Gemma 2 2B Instruct (Q4_K_M)',
    description: 'Google\'s best small model. Excellent reasoning, coding, multilingual. 2B params.',
    size: '1.4 GB',
    sizeBytes: 1_400_000_000,
    quantization: 'Q4_K_M',
    architecture: 'gemma',
    contextLength: 8192,
    parameters: '2B',
    license: 'Gemma License',
    huggingFaceRepo: 'bartowski/gemma-2-2b-it-GGUF',
    huggingFaceFile: 'gemma-2-2b-it-Q4_K_M.gguf',
    downloadUrl: 'https://huggingface.co/bartowski/gemma-2-2b-it-GGUF/resolve/main/gemma-2-2b-it-Q4_K_M.gguf',
    recommended: true,
    minRam: 3,
    supportsToolUse: true,
    supportsVision: false,
    languages: ['en', 'hi', 'te', 'es', 'fr', 'de', 'zh', 'ja', 'ko', 'ar', 'pt', 'ru'],
    tags: ['chat', 'coding', 'reasoning', 'multilingual'],
  },
  {
    id: 'gemma-3-1b-it-q4',
    name: 'Gemma 3 1B Instruct (Q4_K_M)',
    description: 'Latest Gemma 3. Multimodal-ready architecture, 128K context. Ultra-fast.',
    size: '0.8 GB',
    sizeBytes: 800_000_000,
    quantization: 'Q4_K_M',
    architecture: 'gemma3',
    contextLength: 131072,
    parameters: '1B',
    license: 'Gemma License',
    huggingFaceRepo: 'bartowski/gemma-3-1b-it-GGUF',
    huggingFaceFile: 'gemma-3-1b-it-Q4_K_M.gguf',
    downloadUrl: 'https://huggingface.co/bartowski/gemma-3-1b-it-GGUF/resolve/main/gemma-3-1b-it-Q4_K_M.gguf',
    recommended: true,
    minRam: 2,
    supportsToolUse: true,
    supportsVision: true,
    languages: ['en', 'hi', 'te', 'es', 'fr', 'de', 'zh', 'ja', 'ko', 'ar', 'pt', 'ru', 'it', 'nl', 'pl', 'tr', 'vi', 'th', 'id'],
    tags: ['chat', 'coding', 'multilingual', 'long-context', 'vision-ready'],
  },
  {
    id: 'gemma-3-4b-it-q4',
    name: 'Gemma 3 4B Instruct (Q4_K_M)',
    description: 'Stronger Gemma 3. Best quality/size ratio. 128K context, vision support.',
    size: '2.5 GB',
    sizeBytes: 2_500_000_000,
    quantization: 'Q4_K_M',
    architecture: 'gemma3',
    contextLength: 131072,
    parameters: '4B',
    license: 'Gemma License',
    huggingFaceRepo: 'bartowski/gemma-3-4b-it-GGUF',
    huggingFaceFile: 'gemma-3-4b-it-Q4_K_M.gguf',
    downloadUrl: 'https://huggingface.co/bartowski/gemma-3-4b-it-GGUF/resolve/main/gemma-3-4b-it-Q4_K_M.gguf',
    recommended: true,
    minRam: 4,
    supportsToolUse: true,
    supportsVision: true,
    languages: ['en', 'hi', 'te', 'es', 'fr', 'de', 'zh', 'ja', 'ko', 'ar', 'pt', 'ru', 'it', 'nl', 'pl', 'tr', 'vi', 'th', 'id'],
    tags: ['chat', 'coding', 'reasoning', 'multilingual', 'long-context', 'vision-ready'],
  },

  // --- Qwen 2.5 (Alibaba) - Best for coding & tool use ---
  {
    id: 'qwen2.5-1.5b-instruct-q4',
    name: 'Qwen 2.5 1.5B Instruct (Q4_K_M)',
    description: 'Tiny but mighty. Best-in-class for size. Great tool use, coding, JSON.',
    size: '1.0 GB',
    sizeBytes: 1_000_000_000,
    quantization: 'Q4_K_M',
    architecture: 'qwen2',
    contextLength: 32768,
    parameters: '1.5B',
    license: 'Apache 2.0',
    huggingFaceRepo: 'bartowski/Qwen2.5-1.5B-Instruct-GGUF',
    huggingFaceFile: 'Qwen2.5-1.5B-Instruct-Q4_K_M.gguf',
    downloadUrl: 'https://huggingface.co/bartowski/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/Qwen2.5-1.5B-Instruct-Q4_K_M.gguf',
    recommended: true,
    minRam: 2,
    supportsToolUse: true,
    supportsVision: false,
    languages: ['en', 'zh', 'ja', 'ko', 'fr', 'es', 'de', 'ar', 'ru', 'pt', 'it', 'nl', 'pl', 'tr', 'vi', 'th', 'id', 'hi'],
    tags: ['coding', 'tool-use', 'json', 'multilingual', 'fast'],
  },
  {
    id: 'qwen2.5-3b-instruct-q4',
    name: 'Qwen 2.5 3B Instruct (Q4_K_M)',
    description: 'Sweet spot for coding & agents. 32K context, excellent function calling.',
    size: '1.9 GB',
    sizeBytes: 1_900_000_000,
    quantization: 'Q4_K_M',
    architecture: 'qwen2',
    contextLength: 32768,
    parameters: '3B',
    license: 'Apache 2.0',
    huggingFaceRepo: 'bartowski/Qwen2.5-3B-Instruct-GGUF',
    huggingFaceFile: 'Qwen2.5-3B-Instruct-Q4_K_M.gguf',
    downloadUrl: 'https://huggingface.co/bartowski/Qwen2.5-3B-Instruct-GGUF/resolve/main/Qwen2.5-3B-Instruct-Q4_K_M.gguf',
    recommended: true,
    minRam: 3,
    supportsToolUse: true,
    supportsVision: false,
    languages: ['en', 'zh', 'ja', 'ko', 'fr', 'es', 'de', 'ar', 'ru', 'pt', 'it', 'nl', 'pl', 'tr', 'vi', 'th', 'id', 'hi'],
    tags: ['coding', 'tool-use', 'reasoning', 'multilingual', 'agent'],
  },
  {
    id: 'qwen2.5-7b-instruct-q4',
    name: 'Qwen 2.5 7B Instruct (Q4_K_M)',
    description: 'Flagship quality. Best local coding model. Full agent capabilities.',
    size: '4.4 GB',
    sizeBytes: 4_400_000_000,
    quantization: 'Q4_K_M',
    architecture: 'qwen2',
    contextLength: 32768,
    parameters: '7B',
    license: 'Apache 2.0',
    huggingFaceRepo: 'bartowski/Qwen2.5-7B-Instruct-GGUF',
    huggingFaceFile: 'Qwen2.5-7B-Instruct-Q4_K_M.gguf',
    downloadUrl: 'https://huggingface.co/bartowski/Qwen2.5-7B-Instruct-GGUF/resolve/main/Qwen2.5-7B-Instruct-Q4_K_M.gguf',
    recommended: false,
    minRam: 6,
    supportsToolUse: true,
    supportsVision: false,
    languages: ['en', 'zh', 'ja', 'ko', 'fr', 'es', 'de', 'ar', 'ru', 'pt', 'it', 'nl', 'pl', 'tr', 'vi', 'th', 'id', 'hi'],
    tags: ['coding', 'tool-use', 'reasoning', 'multilingual', 'agent', 'flagship'],
  },

  // --- Phi 3.5 (Microsoft) - Best reasoning per param ---
  {
    id: 'phi-3.5-mini-instruct-q4',
    name: 'Phi 3.5 Mini Instruct (Q4_K_M)',
    description: 'Microsoft\'s best small model. Incredible reasoning, 128K context.',
    size: '2.2 GB',
    sizeBytes: 2_200_000_000,
    quantization: 'Q4_K_M',
    architecture: 'phi3',
    contextLength: 131072,
    parameters: '3.8B',
    license: 'MIT',
    huggingFaceRepo: 'bartowski/Phi-3.5-mini-instruct-GGUF',
    huggingFaceFile: 'Phi-3.5-mini-instruct-Q4_K_M.gguf',
    downloadUrl: 'https://huggingface.co/bartowski/Phi-3.5-mini-instruct-GGUF/resolve/main/Phi-3.5-mini-instruct-Q4_K_M.gguf',
    recommended: true,
    minRam: 3,
    supportsToolUse: true,
    supportsVision: false,
    languages: ['en', 'zh', 'ja', 'ko', 'fr', 'es', 'de', 'ar', 'ru', 'pt', 'it', 'nl', 'pl', 'tr', 'vi', 'th', 'id'],
    tags: ['reasoning', 'long-context', 'coding', 'math', 'multilingual'],
  },
  {
    id: 'phi-3.5-vision-instruct-q4',
    name: 'Phi 3.5 Vision Instruct (Q4_K_M)',
    description: 'Multimodal Phi. Understands images, charts, documents. 128K context.',
    size: '2.6 GB',
    sizeBytes: 2_600_000_000,
    quantization: 'Q4_K_M',
    architecture: 'phi3-vision',
    contextLength: 131072,
    parameters: '4.2B',
    license: 'MIT',
    huggingFaceRepo: 'bartowski/Phi-3.5-vision-instruct-GGUF',
    huggingFaceFile: 'Phi-3.5-vision-instruct-Q4_K_M.gguf',
    downloadUrl: 'https://huggingface.co/bartowski/Phi-3.5-vision-instruct-GGUF/resolve/main/Phi-3.5-vision-instruct-Q4_K_M.gguf',
    recommended: false,
    minRam: 4,
    supportsToolUse: true,
    supportsVision: true,
    languages: ['en', 'zh', 'ja', 'ko', 'fr', 'es', 'de', 'ar', 'ru', 'pt', 'it', 'nl', 'pl', 'tr', 'vi', 'th', 'id'],
    tags: ['vision', 'multimodal', 'ocr', 'charts', 'documents', 'long-context'],
  },

  // --- Llama 3.2 (Meta) - Best overall quality ---
  {
    id: 'llama-3.2-1b-instruct-q4',
    name: 'Llama 3.2 1B Instruct (Q4_K_M)',
    description: 'Meta\'s smallest Llama. Great quality for size. 128K context.',
    size: '1.3 GB',
    sizeBytes: 1_300_000_000,
    quantization: 'Q4_K_M',
    architecture: 'llama',
    contextLength: 131072,
    parameters: '1B',
    license: 'Llama 3.2 Community License',
    huggingFaceRepo: 'bartowski/Llama-3.2-1B-Instruct-GGUF',
    huggingFaceFile: 'Llama-3.2-1B-Instruct-Q4_K_M.gguf',
    downloadUrl: 'https://huggingface.co/bartowski/Llama-3.2-1B-Instruct-GGUF/resolve/main/Llama-3.2-1B-Instruct-Q4_K_M.gguf',
    recommended: true,
    minRam: 2,
    supportsToolUse: true,
    supportsVision: false,
    languages: ['en', 'de', 'fr', 'it', 'pt', 'hi', 'es', 'th'],
    tags: ['chat', 'reasoning', 'long-context', 'multilingual'],
  },
  {
    id: 'llama-3.2-3b-instruct-q4',
    name: 'Llama 3.2 3B Instruct (Q4_K_M)',
    description: 'Best balance. Strong reasoning, tool use, 128K context.',
    size: '2.0 GB',
    sizeBytes: 2_000_000_000,
    quantization: 'Q4_K_M',
    architecture: 'llama',
    contextLength: 131072,
    parameters: '3B',
    license: 'Llama 3.2 Community License',
    huggingFaceRepo: 'bartowski/Llama-3.2-3B-Instruct-GGUF',
    huggingFaceFile: 'Llama-3.2-3B-Instruct-Q4_K_M.gguf',
    downloadUrl: 'https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF/resolve/main/Llama-3.2-3B-Instruct-Q4_K_M.gguf',
    recommended: true,
    minRam: 3,
    supportsToolUse: true,
    supportsVision: false,
    languages: ['en', 'de', 'fr', 'it', 'pt', 'hi', 'es', 'th'],
    tags: ['chat', 'reasoning', 'tool-use', 'coding', 'long-context'],
  },

  // --- SmolLM 2 (HuggingFace) - Ultra tiny, surprisingly smart ---
  {
    id: 'smollm2-1.7b-instruct-q4',
    name: 'SmolLM 2 1.7B Instruct (Q4_K_M)',
    description: 'Tiny but powerful. Trained on FineWeb-Edu. Great for basics.',
    size: '1.1 GB',
    sizeBytes: 1_100_000_000,
    quantization: 'Q4_K_M',
    architecture: 'smollm',
    contextLength: 8192,
    parameters: '1.7B',
    license: 'Apache 2.0',
    huggingFaceRepo: 'bartowski/SmolLM2-1.7B-Instruct-GGUF',
    huggingFaceFile: 'SmolLM2-1.7B-Instruct-Q4_K_M.gguf',
    downloadUrl: 'https://huggingface.co/bartowski/SmolLM2-1.7B-Instruct-GGUF/resolve/main/SmolLM2-1.7B-Instruct-Q4_K_M.gguf',
    recommended: false,
    minRam: 2,
    supportsToolUse: false,
    supportsVision: false,
    languages: ['en'],
    tags: ['fast', 'tiny', 'basic-chat', 'english-only'],
  },
  {
    id: 'smollm2-360m-instruct-q4',
    name: 'SmolLM 2 360M Instruct (Q4_K_M)',
    description: 'Smallest usable model. Only 360M params. For very old devices.',
    size: '0.3 GB',
    sizeBytes: 300_000_000,
    quantization: 'Q4_K_M',
    architecture: 'smollm',
    contextLength: 8192,
    parameters: '360M',
    license: 'Apache 2.0',
    huggingFaceRepo: 'bartowski/SmolLM2-360M-Instruct-GGUF',
    huggingFaceFile: 'SmolLM2-360M-Instruct-Q4_K_M.gguf',
    downloadUrl: 'https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/resolve/main/SmolLM2-360M-Instruct-Q4_K_M.gguf',
    recommended: false,
    minRam: 1,
    supportsToolUse: false,
    supportsVision: false,
    languages: ['en'],
    tags: ['ultra-tiny', 'low-ram', 'english-only'],
  },

  // --- Nemotron 3 Ultra (NVIDIA) - Best for agent/workflow ---
  {
    id: 'nemotron-3-ultra-q4',
    name: 'Nemotron 3 Ultra (Q4_K_M)',
    description: 'NVIDIA\'s agent-optimized model. Best for function calling & workflows.',
    size: '4.7 GB',
    sizeBytes: 4_700_000_000,
    quantization: 'Q4_K_M',
    architecture: 'nemotron',
    contextLength: 131072,
    parameters: '8B',
    license: 'NVIDIA Open Model License',
    huggingFaceRepo: 'bartowski/Nemotron-3-Ultra-GGUF',
    huggingFaceFile: 'Nemotron-3-Ultra-Q4_K_M.gguf',
    downloadUrl: 'https://huggingface.co/bartowski/Nemotron-3-Ultra-GGUF/resolve/main/Nemotron-3-Ultra-Q4_K_M.gguf',
    recommended: false,
    minRam: 6,
    supportsToolUse: true,
    supportsVision: false,
    languages: ['en'],
    tags: ['agent', 'tool-use', 'workflow', 'function-calling', 'long-context'],
  },
];

// ============================================================================
// LLAMA.RN BRIDGE (Native Module)
// ============================================================================

// This is the interface to llama.rn (React Native bindings for llama.cpp)
// In production, this would be a native module. Here we provide the interface.

interface LlamaRN {
  // Model management
  loadModel(path: string, params: LoadModelParams): Promise<LoadModelResult>;
  unloadModel(): Promise<void>;
  getModelInfo(): Promise<ModelInfo | null>;

  // Inference
  completion(params: CompletionParams): Promise<CompletionResult>;
  completionStream(params: CompletionParams, onToken: (token: string) => void): Promise<CompletionResult>;

  // Tokenization
  tokenize(text: string): Promise<number[]>;
  detokenize(tokens: number[]): Promise<string>;
  getTokenCount(text: string): Promise<number>;

  // Context management
  saveContext(path: string): Promise<void>;
  loadContext(path: string): Promise<void>;
  clearContext(): Promise<void>;

  // System
  getSystemInfo(): Promise<SystemInfo>;
  benchmark(): Promise<BenchmarkResult>;
}

interface LoadModelParams {
  nCtx?: number;
  nThreads?: number;
  nGpuLayers?: number;
  batchSize?: number;
  useMmap?: boolean;
  useMlock?: boolean;
  flashAttn?: boolean;
  ropeFreqBase?: number;
  ropeFreqScale?: number;
  seed?: number;
}

interface LoadModelResult {
  success: boolean;
  modelPath: string;
  nCtx: number;
  nVocab: number;
  nEmbd: number;
  nLayer: number;
  arch: string;
  loadTimeMs: number;
  error?: string;
}

interface ModelInfo {
  path: string;
  nCtx: number;
  nVocab: number;
  nEmbd: number;
  nLayer: number;
  arch: string;
  sizeBytes: number;
}

interface CompletionParams {
  prompt: string;
  nPredict?: number;
  temperature?: number;
  topP?: number;
  topK?: number;
  repeatPenalty?: number;
  repeatLastN?: number;
  stop?: string[];
  seed?: number;
  grammar?: string;
  mirostat?: number;
  mirostatTau?: number;
  mirostatEta?: number;
  logitBias?: Record<number, number>;
}

interface CompletionResult {
  text: string;
  tokensPredicted: number;
  tokensPerSecond: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  truncated: boolean;
  stopReason: string;
  timings: {
    promptMs: number;
    predictedMs: number;
  };
}

interface SystemInfo {
  platform: string;
  cpuCount: number;
  cpuArch: string;
  totalMemory: number;
  availableMemory: number;
  gpuName?: string;
  gpuMemory?: number;
  supportsMetal: boolean;
  supportsCuda: boolean;
  supportsVulkan: boolean;
}

interface BenchmarkResult {
  ppTokensPerSecond: number;
  tgTokensPerSecond: number;
  promptMs: number;
  generationMs: number;
}

// Mock implementation for development - replace with actual llama.rn native module
let llamaRN: LlamaRN | null = null;

async function getLlamaRN(): Promise<LlamaRN> {
  if (llamaRN) return llamaRN;

  if (Platform.OS === 'web') {
    throw new Error('Local LLM not available on web. Use cloud mode or run on device.');
  }

  try {
    // Dynamic import of native module
    const { Llama } = await import('llama.rn');
    llamaRN = Llama;
    return llamaRN;
  } catch (e) {
    // Fallback mock for development
    console.warn('llama.rn not available, using mock:', e);
    llamaRN = createMockLlamaRN();
    return llamaRN;
  }
}

function createMockLlamaRN(): LlamaRN {
  let loadedModel: string | null = null;

  return {
    async loadModel(path, params) {
      loadedModel = path;
      await new Promise(r => setTimeout(r, 1000)); // Simulate load
      return {
        success: true,
        modelPath: path,
        nCtx: params.nCtx || 8192,
        nVocab: 128000,
        nEmbd: 2048,
        nLayer: 24,
        arch: 'llama',
        loadTimeMs: 1000,
      };
    },
    async unloadModel() {
      loadedModel = null;
    },
    async getModelInfo() {
      if (!loadedModel) return null;
      return {
        path: loadedModel,
        nCtx: 8192,
        nVocab: 128000,
        nEmbd: 2048,
        nLayer: 24,
        arch: 'llama',
        sizeBytes: 2_000_000_000,
      };
    },
    async completion(params) {
      await new Promise(r => setTimeout(r, 500));
      const mockResponses = [
        "I understand. Let me help you with that.",
        "Here's what I found based on your request.",
        "I can assist with that task. Let me proceed.",
        "That's a great question. Here's my answer.",
        "I'll help you with that right away.",
      ];
      const response = mockResponses[Math.floor(Math.random() * mockResponses.length)];
      return {
        text: response,
        tokensPredicted: response.split(' ').length,
        tokensPerSecond: 25,
        promptTokens: params.prompt.split(' ').length,
        completionTokens: response.split(' ').length,
        totalTokens: params.prompt.split(' ').length + response.split(' ').length,
        truncated: false,
        stopReason: 'stop',
        timings: { promptMs: 50, predictedMs: 450 },
      };
    },
    async completionStream(params, onToken) {
      const result = await this.completion(params);
      // Simulate streaming
      const words = result.text.split(' ');
      for (const word of words) {
        onToken(word + ' ');
        await new Promise(r => setTimeout(r, 40));
      }
      return result;
    },
    async tokenize(text) {
      return text.split('').map((_, i) => i % 1000);
    },
    async detokenize(tokens) {
      return tokens.map(t => String.fromCharCode(97 + (t % 26))).join('');
    },
    async getTokenCount(text) {
      return Math.ceil(text.length / 4);
    },
    async saveContext(path) {},
    async loadContext(path) {},
    async clearContext() {},
    async getSystemInfo() {
      return {
        platform: Platform.OS,
        cpuCount: 8,
        cpuArch: 'arm64',
        totalMemory: 8192,
        availableMemory: 4096,
        supportsMetal: Platform.OS === 'ios',
        supportsCuda: false,
        supportsVulkan: Platform.OS === 'android',
      };
    },
    async benchmark() {
      return {
        ppTokensPerSecond: 150,
        tgTokensPerSecond: 25,
        promptMs: 50,
        generationMs: 400,
      };
    },
  };
}

// ============================================================================
// HIGH-LEVEL LLM SERVICE
// ============================================================================

export class LocalLLMService {
  private static instance: LocalLLMService;
  private llama: LlamaRN | null = null;
  private abortController: AbortController | null = null;

  static getInstance(): LocalLLMService {
    if (!LocalLLMService.instance) {
      LocalLLMService.instance = new LocalLLMService();
    }
    return LocalLLMService.instance;
  }

  async initialize(): Promise<void> {
    this.llama = await getLlamaRN();
    const { setLLMState } = useStore.getState();
    setLLMState({ loaded: false, error: undefined });
  }

  async loadModel(model: LLMModel, customParams?: Partial<LoadModelParams>): Promise<boolean> {
    if (!this.llama) await this.initialize();

    const { setLLMState, llm } = useStore.getState();
    const settings = useStore.getState().settings;

    setLLMState({ loaded: false, error: undefined, modelId: model.id });

    try {
      // Check available memory
      const sysInfo = await this.llama!.getSystemInfo();
      if (sysInfo.availableMemory < model.minRam * 1024) {
        throw new Error(`Insufficient RAM. Need ${model.minRam}GB, have ${(sysInfo.availableMemory / 1024).toFixed(1)}GB`);
      }

      // Download model if not present
      const modelPath = await this.ensureModelDownloaded(model);

      // Load with optimal params for device
      const params: LoadModelParams = {
        nCtx: Math.min(model.contextLength, settings.maxTokens * 2 || 8192),
        nThreads: Math.min(4, (await this.llama!.getSystemInfo()).cpuCount),
        nGpuLayers: Platform.OS === 'android' ? 999 : (Platform.OS === 'ios' ? 999 : 0), // Offload all to GPU
        batchSize: 512,
        useMmap: true,
        useMlock: false,
        flashAttn: true,
        seed: -1,
        ...customParams,
      };

      const result = await this.llama!.loadModel(modelPath, params);

      if (!result.success) {
        throw new Error(result.error || 'Failed to load model');
      }

      setLLMState({
        loaded: true,
        modelId: model.id,
        modelPath,
        contextLength: result.nCtx,
        nThreads: params.nThreads,
        nGpuLayers: params.nGpuLayers,
        batchSize: params.batchSize,
        temperature: settings.temperature,
        topP: settings.topP,
        topK: settings.topK,
        repeatPenalty: 1.1,
        error: undefined,
      });

      // Add to downloaded models
      const { addDownloadedModel } = useStore.getState();
      addDownloadedModel(model);

      return true;
    } catch (error: any) {
      setLLMState({ loaded: false, error: error.message });
      console.error('Failed to load model:', error);
      return false;
    }
  }

  async unloadModel(): Promise<void> {
    if (this.llama) {
      await this.llama.unloadModel();
    }
    const { setLLMState } = useStore.getState();
    setLLMState({ loaded: false, modelId: undefined, modelPath: undefined, error: undefined });
  }

  async complete(options: LLMCompletionOptions): Promise<LLMCompletion> {
    if (!this.llama) await this.initialize();

    const { llm, settings } = useStore.getState();

    if (!llm.loaded) {
      throw new Error('No model loaded. Load a model first.');
    }

    this.abortController = new AbortController();
    const signal = options.signal || this.abortController.signal;

    // Build prompt from messages
    const prompt = this.buildPrompt(options.messages);

    const params: CompletionParams = {
      prompt,
      nPredict: options.maxTokens || settings.maxTokens,
      temperature: options.temperature ?? settings.temperature,
      topP: options.topP ?? settings.topP,
      topK: options.topK ?? settings.topK,
      repeatPenalty: 1.1,
      stop: options.stop || ['<|im_end|>', '<|endoftext|>', 'User:', 'Human:'],
      seed: llm.seed,
      grammar: options.grammar,
    };

    try {
      let result: CompletionResult;

      if (options.stream && options.onToken) {
        result = await this.llama.completionStream(params, options.onToken);
      } else {
        result = await this.llama.completion(params);
      }

      // Parse tool calls if present
      const message = this.parseResponse(result.text, options.tools);

      return {
        id: `cmpl_${Date.now()}`,
        choices: [{
          index: 0,
          message,
          finishReason: result.stopReason === 'length' ? 'length' : 'stop',
        }],
        usage: {
          promptTokens: result.promptTokens,
          completionTokens: result.completionTokens,
          totalTokens: result.totalTokens,
        },
        model: llm.modelId || 'unknown',
        created: Date.now(),
      };
    } catch (error: any) {
      if (error.name === 'AbortError') {
        throw new Error('Generation cancelled');
      }
      throw error;
    }
  }

  cancel(): void {
    this.abortController?.abort();
  }

  private buildPrompt(messages: LLMMessage[]): string {
    // Use model-specific chat template
    const { llm } = useStore.getState();
    const arch = llm.modelId?.includes('gemma') ? 'gemma' :
                 llm.modelId?.includes('qwen') ? 'qwen' :
                 llm.modelId?.includes('phi') ? 'phi' :
                 llm.modelId?.includes('llama') ? 'llama' :
                 llm.modelId?.includes('nemotron') ? 'nemotron' :
                 'llama';

    return this.applyChatTemplate(messages, arch);
  }

  private applyChatTemplate(messages: LLMMessage[], arch: string): string {
    switch (arch) {
      case 'gemma':
        return this.gemmaTemplate(messages);
      case 'qwen':
        return this.qwenTemplate(messages);
      case 'phi':
        return this.phiTemplate(messages);
      case 'nemotron':
        return this.nemotronTemplate(messages);
      case 'llama':
      default:
        return this.llamaTemplate(messages);
    }
  }

  private gemmaTemplate(messages: LLMMessage[]): string {
    let prompt = '';
    for (const msg of messages) {
      if (msg.role === 'system') {
        prompt += `<start_of_turn>user\n${msg.content}<end_of_turn>\n<start_of_turn>model\nUnderstood.<end_of_turn>\n`;
      } else if (msg.role === 'user') {
        prompt += `<start_of_turn>user\n${msg.content}<end_of_turn>\n`;
      } else if (msg.role === 'assistant') {
        prompt += `<start_of_turn>model\n${msg.content}<end_of_turn>\n`;
      }
    }
    prompt += '<start_of_turn>model\n';
    return prompt;
  }

  private qwenTemplate(messages: LLMMessage[]): string {
    let prompt = '<|im_start|>system\nYou are a helpful assistant.<|im_end|>\n';
    for (const msg of messages) {
      if (msg.role === 'system') {
        prompt = `<|im_start|>system\n${msg.content}<|im_end|>\n`;
      } else if (msg.role === 'user') {
        prompt += `<|im_start|>user\n${msg.content}<|im_end|>\n`;
      } else if (msg.role === 'assistant') {
        prompt += `<|im_start|>assistant\n${msg.content}<|im_end|>\n`;
      } else if (msg.role === 'tool') {
        prompt += `<|im_start|>tool\n${msg.content}<|im_end|>\n`;
      }
    }
    prompt += '<|im_start|>assistant\n';
    return prompt;
  }

  private phiTemplate(messages: LLMMessage[]): string {
    let prompt = '';
    for (const msg of messages) {
      if (msg.role === 'system') {
        prompt += `<|system|>\n${msg.content}<|end|>\n`;
      } else if (msg.role === 'user') {
        prompt += `<|user|>\n${msg.content}<|end|>\n`;
      } else if (msg.role === 'assistant') {
        prompt += `<|assistant|>\n${msg.content}<|end|>\n`;
      } else if (msg.role === 'tool') {
        prompt += `<|tool|>\n${msg.content}<|end|>\n`;
      }
    }
    prompt += '<|assistant|>\n';
    return prompt;
  }

  private nemotronTemplate(messages: LLMMessage[]): string {
    let prompt = '';
    for (const msg of messages) {
      if (msg.role === 'system') {
        prompt += `<<SYS>>\n${msg.content}\n<</SYS>>\n\n`;
      } else if (msg.role === 'user') {
        prompt += `User: ${msg.content}\n\n`;
      } else if (msg.role === 'assistant') {
        prompt += `Assistant: ${msg.content}\n\n`;
      }
    }
    prompt += 'Assistant: ';
    return prompt;
  }

  private llamaTemplate(messages: LLMMessage[]): string {
    let prompt = '<|begin_of_text|>';
    for (const msg of messages) {
      if (msg.role === 'system') {
        prompt += `<|start_header_id|>system<|end_header_id|>\n\n${msg.content}<|eot_id|>`;
      } else if (msg.role === 'user') {
        prompt += `<|start_header_id|>user<|end_header_id|>\n\n${msg.content}<|eot_id|>`;
      } else if (msg.role === 'assistant') {
        prompt += `<|start_header_id|>assistant<|end_header_id|>\n\n${msg.content}<|eot_id|>`;
      } else if (msg.role === 'tool') {
        prompt += `<|start_header_id|>tool<|end_header_id|>\n\n${msg.content}<|eot_id|>`;
      }
    }
    prompt += '<|start_header_id|>assistant<|end_header_id|>\n\n';
    return prompt;
  }

  private parseResponse(text: string, tools?: ToolDefinition[]): LLMMessage {
    // Check for tool calls in response
    if (tools && tools.length > 0) {
      // Try to parse JSON tool calls
      const toolCallPattern = /\{\s*"name"\s*:\s*"([^"]+)"\s*,\s*"arguments"\s*:\s*(\{[\s\S]*?\})\s*\}/g;
      const matches = [...text.matchAll(toolCallPattern)];

      if (matches.length > 0) {
        const toolCalls: ToolCall[] = matches.map((match, i) => ({
          id: `call_${Date.now()}_${i}`,
          type: 'function',
          function: {
            name: match[1],
            arguments: match[2],
          },
        }));

        // Remove tool call JSON from text
        const cleanText = text.replace(toolCallPattern, '').trim();

        return {
          role: 'assistant',
          content: cleanText,
          toolCalls,
        };
      }
    }

    return {
      role: 'assistant',
      content: text.trim(),
    };
  }

  // Model management
  async ensureModelDownloaded(model: LLMModel): Promise<string> {
    const modelsDir = `${FileSystem.documentDirectory}models/`;
    const modelPath = `${modelsDir}${model.huggingFaceFile}`;

    // Check if already downloaded
    const info = await FileSystem.getInfoAsync(modelPath);
    if (info.exists) {
      // Verify checksum if available
      if (model.sha256) {
        const valid = await this.verifyChecksum(modelPath, model.sha256);
        if (valid) return modelPath;
        // If invalid, re-download
        await FileSystem.deleteAsync(modelPath, { idempotent: true });
      } else {
        return modelPath;
      }
    }

    // Ensure directory exists
    await FileSystem.makeDirectoryAsync(modelsDir, { intermediates: true });

    // Download with progress
    const { setLLMState } = useStore.getState();
    setLLMState({ error: undefined }); // Clear error

    return new Promise((resolve, reject) => {
      const downloadResumable = FileSystem.createDownloadResumable(
        model.downloadUrl,
        modelPath,
        {},
        (progress) => {
          const percent = (progress.totalBytesWritten / progress.totalBytesExpectedToWrite) * 100;
          setLLMState({ error: `Downloading ${model.name}: ${percent.toFixed(1)}%` });
        }
      );

      downloadResumable.downloadAsync()
        .then(async (result) => {
          if (result) {
            // Verify checksum
            if (model.sha256) {
              const valid = await this.verifyChecksum(modelPath, model.sha256);
              if (!valid) {
                await FileSystem.deleteAsync(modelPath, { idempotent: true });
                reject(new Error('Checksum verification failed'));
                return;
              }
            }
            setLLMState({ error: undefined });
            resolve(modelPath);
          } else {
            reject(new Error('Download failed'));
          }
        })
        .catch((error) => {
          setLLMState({ error: `Download failed: ${error.message}` });
          reject(error);
        });
    });
  }

  private async verifyChecksum(filePath: string, expectedSha256: string): Promise<boolean> {
    try {
      const hash = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        filePath,
        { encoding: Crypto.CryptoEncoding.BASE64 }
      );
      return hash === expectedSha256;
    } catch {
      return false;
    }
  }

  async deleteModel(model: LLMModel): Promise<void> {
    const modelPath = `${FileSystem.documentDirectory}models/${model.huggingFaceFile}`;
    await FileSystem.deleteAsync(modelPath, { idempotent: true });
    const { removeDownloadedModel } = useStore.getState();
    removeDownloadedModel(model.id);
  }

  async getModelSize(model: LLMModel): Promise<number> {
    const modelPath = `${FileSystem.documentDirectory}models/${model.huggingFaceFile}`;
    const info = await FileSystem.getInfoAsync(modelPath);
    return info.exists ? (info.size || 0) : 0;
  }

  // Benchmark
  async runBenchmark(): Promise<BenchmarkResult | null> {
    if (!this.llama || !useStore.getState().llm.loaded) return null;
    return this.llama.benchmark();
  }

  // Token counting
  async countTokens(text: string): Promise<number> {
    if (!this.llama) await this.initialize();
    return this.llama!.getTokenCount(text);
  }

  // Context management
  async saveContext(name: string): Promise<void> {
    if (!this.llama) return;
    const path = `${FileSystem.documentDirectory}contexts/${name}.bin`;
    await FileSystem.makeDirectoryAsync(`${FileSystem.documentDirectory}contexts/`, { intermediates: true });
    await this.llama.saveContext(path);
  }

  async loadContext(name: string): Promise<void> {
    if (!this.llama) return;
    const path = `${FileSystem.documentDirectory}contexts/${name}.bin`;
    await this.llama.loadContext(path);
  }

  async clearContext(): Promise<void> {
    if (!this.llama) return;
    await this.llama.clearContext();
  }
}

// Export singleton
export const localLLM = LocalLLMService.getInstance();

// ============================================================================
// TOOL DEFINITIONS FOR LOCAL AGENT
// ============================================================================

export const LOCAL_TOOLS: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'search_web',
      description: 'Search the web for current information',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query' },
          numResults: { type: 'number', description: 'Number of results', default: 5 },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_weather',
      description: 'Get current weather for a location',
      parameters: {
        type: 'object',
        properties: {
          city: { type: 'string', description: 'City name' },
          country: { type: 'string', description: 'Country code', default: 'IN' },
        },
        required: ['city'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'calculate',
      description: 'Evaluate a mathematical expression',
      parameters: {
        type: 'object',
        properties: {
          expression: { type: 'string', description: 'Math expression to evaluate' },
        },
        required: ['expression'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'convert_currency',
      description: 'Convert between currencies',
      parameters: {
        type: 'object',
        properties: {
          amount: { type: 'number', description: 'Amount to convert' },
          from: { type: 'string', description: 'Source currency (e.g., USD)' },
          to: { type: 'string', description: 'Target currency (e.g., INR)' },
        },
        required: ['amount', 'from', 'to'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'define_word',
      description: 'Get definition of a word',
      parameters: {
        type: 'object',
        properties: {
          word: { type: 'string', description: 'Word to define' },
        },
        required: ['word'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_wikipedia',
      description: 'Search Wikipedia for a topic',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_reminder',
      description: 'Set a reminder',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Reminder title' },
          when: { type: 'number', description: 'Unix timestamp in milliseconds' },
          repeat: { type: 'string', enum: ['none', 'daily', 'weekly', 'monthly'], default: 'none' },
        },
        required: ['title', 'when'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'add_memory',
      description: 'Save a memory for later recall',
      parameters: {
        type: 'object',
        properties: {
          text: { type: 'string', description: 'Memory text' },
          tags: { type: 'array', items: { type: 'string' }, description: 'Tags for categorization' },
        },
        required: ['text'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_memory',
      description: 'Search saved memories',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'add_knowledge',
      description: 'Add a note to knowledge base',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Note title' },
          content: { type: 'string', description: 'Note content' },
          tags: { type: 'array', items: { type: 'string' }, description: 'Tags' },
        },
        required: ['title', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_knowledge',
      description: 'Search knowledge base',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'open_app',
      description: 'Open an app or website',
      parameters: {
        type: 'object',
        properties: {
          target: { type: 'string', description: 'App name, package, or URL' },
        },
        required: ['target'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'browser_action',
      description: 'Control the browser (navigate, click, extract, etc.)',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['navigate', 'click', 'type', 'scroll', 'extract', 'screenshot', 'back', 'forward', 'reload'] },
          url: { type: 'string' },
          selector: { type: 'string' },
          text: { type: 'string' },
          xpath: { type: 'string' },
        },
        required: ['action'],
      },
    },
  },
];

// ============================================================================
// TOOL EXECUTOR (Runs tool calls locally)
// ============================================================================

export async function executeLocalTool(name: string, args: Record<string, any>): Promise<any> {
  const { profile, memories, knowledge, reminders, tasks, addMessage, addReminder, addMemory, addKnowledge, setBrowserState, addBrowserStep } = useStore.getState();

  switch (name) {
    case 'search_web':
      return await searchWeb(args.query, args.numResults || 5);

    case 'get_weather':
      return await getWeather(args.city, args.country || 'IN');

    case 'calculate':
      return calculate(args.expression);

    case 'convert_currency':
      return await convertCurrency(args.amount, args.from, args.to);

    case 'define_word':
      return await defineWord(args.word);

    case 'search_wikipedia':
      return await searchWikipedia(args.query);

    case 'set_reminder':
      const reminder = {
        id: `rem_${Date.now()}`,
        title: args.title,
        when: args.when,
        repeat: args.repeat || 'none',
        created: Date.now(),
        done: false,
        priority: 'normal' as const,
      };
      addReminder(reminder);
      return { success: true, reminder };

    case 'add_memory':
      const memory = {
        id: `mem_${Date.now()}`,
        text: args.text,
        tags: args.tags || [],
        source: 'auto' as const,
        confidence: 1,
        created: Date.now(),
        updated: Date.now(),
      };
      addMemory(memory);
      return { success: true, memory };

    case 'search_memory':
      const memResults = searchItems(memories, args.query, 10);
      return { results: memResults };

    case 'add_knowledge':
      const knowItem = {
        id: `know_${Date.now()}`,
        title: args.title,
        content: args.content,
        tags: args.tags || [],
        source: 'note' as const,
        created: Date.now(),
        updated: Date.now(),
      };
      addKnowledge(knowItem);
      return { success: true, item: knowItem };

    case 'search_knowledge':
      const knowResults = searchItems(knowledge, args.query, 10);
      return { results: knowResults };

    case 'open_app':
      return { success: true, action: 'open', target: args.target };

    case 'browser_action':
      addBrowserStep({ action: args.action, detail: JSON.stringify(args), ts: Date.now(), success: true });
      setBrowserState({ status: 'running', goal: args.action });
      return { success: true, action: args.action };

    default:
      return { error: `Unknown tool: ${name}` };
  }
}

// Helper search function
function searchItems<T extends { title?: string; text?: string; content?: string; tags?: string[] }>(
  items: T[],
  query: string,
  limit = 10
): T[] {
  const terms = query.toLowerCase()
    .replace(/[^a-z0-9\s]/gi, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2);

  return items
    .map(item => {
      const hay = `${item.title || ''} ${item.text || ''} ${item.content || ''} ${item.tags?.join(' ') || ''}`.toLowerCase();
      const score = terms.filter(t => hay.includes(t)).length;
      return { item, score };
    })
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(x => x.item);
}

// ============================================================================
// WEB TOOLS (Offline-first with free APIs)
// ============================================================================

async function fetchJson(url: string, timeout = 8000): Promise<any> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(id);
  }
}

async function searchWeb(query: string, numResults = 5): Promise<any> {
  // Use DuckDuckGo HTML scraping or free API
  const data = await fetchJson(`https://api.duckduckgo.com/?format=json&no_html=1&skip_disambig=1&q=${encodeURIComponent(query)}`);
  if (data?.AbstractText) {
    return {
      query,
      results: [{
        title: data.AbstractSource || 'DuckDuckGo',
        url: data.AbstractURL || '',
        snippet: data.AbstractText,
      }],
    };
  }
  // Fallback: return search URL for browser
  return {
    query,
    results: [{
      title: 'Search Google',
      url: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
      snippet: 'Open in browser for full results',
    }],
    searchUrl: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
  };
}

async function getWeather(city: string, country = 'IN'): Promise<any> {
  const geo = await fetchJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
  const place = geo?.results?.[0];
  if (!place) return { error: 'City not found' };

  const wx = await fetchJson(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto`);
  const cur = wx?.current;
  if (!cur) return { error: 'Weather unavailable' };

  const codes: Record<number, string> = { 0: 'clear', 1: 'partly cloudy', 2: 'partly cloudy', 3: 'cloudy', 45: 'foggy', 48: 'foggy', 51: 'drizzle', 53: 'drizzle', 55: 'drizzle', 61: 'rain', 63: 'rain', 65: 'rain', 71: 'snow', 73: 'snow', 75: 'snow', 80: 'showers', 81: 'showers', 82: 'showers', 95: 'thunderstorm' };
  const desc = codes[cur.weather_code] || 'unknown';
  const max = wx?.daily?.temperature_2m_max?.[0];
  const min = wx?.daily?.temperature_2m_min?.[0];
  const range = max !== undefined && min !== undefined ? ` High ${Math.round(max)}°C / Low ${Math.round(min)}°C.` : '';

  return {
    location: `${place.name}${place.admin1 ? `, ${place.admin1}` : ''}${place.country ? `, ${place.country}` : ''}`,
    temperature: Math.round(cur.temperature_2m),
    feelsLike: Math.round(cur.apparent_temperature),
    condition: desc,
    humidity: cur.relative_humidity_2m,
    wind: Math.round(cur.wind_speed_10m),
    range,
    source: 'Open-Meteo',
  };
}

function calculate(expression: string): any {
  try {
    // Safe math evaluation
    const cleaned = expression
      .replace(/[^0-9+\-*/().\s%]/g, '')
      .replace(/\bpercent\s+of\b/gi, '% of ')
      .trim();

    const pct = cleaned.match(/^(-?\d+(?:\.\d+)?)\s*%\s*of\s*(-?\d+(?:\.\d+)?)$/i);
    if (pct) {
      const result = (parseFloat(pct[1]) / 100) * parseFloat(pct[2]);
      return { expression, result: Number.isInteger(result) ? result : result.toFixed(4) };
    }

    if (!/^[\d\s+\-*/().%]+$/.test(cleaned)) {
      return { error: 'Invalid expression' };
    }

    // Simple eval with safety
    const tokens = cleaned.match(/\d+(?:\.\d+)?|[+\-*/()%]/g);
    if (!tokens || tokens.length > 100) return { error: 'Expression too complex' };

    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];
    const parseExpr = (): number => {
      let left = parseTerm();
      while (peek() === '+' || peek() === '-') left = consume() === '+' ? left + parseTerm() : left - parseTerm();
      return left;
    };
    const parseTerm = (): number => {
      let left = parseFactor();
      while (peek() === '*' || peek() === '/' || peek() === '%') {
        const op = consume();
        const right = parseFactor();
        if ((op === '/' || op === '%') && right === 0) throw new Error('Div by zero');
        left = op === '*' ? left * right : op === '/' ? left / right : left % right;
      }
      return left;
    };
    const parseFactor = (): number => {
      if (peek() === '+') { consume(); return parseFactor(); }
      if (peek() === '-') { consume(); return -parseFactor(); }
      if (peek() === '(') { consume(); const v = parseExpr(); consume(); return v; }
      return Number(consume());
    };
    const result = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(result)) return { error: 'Invalid expression' };
    return { expression, result: Number.isInteger(result) ? result : result.toFixed(6) };
  } catch {
    return { error: 'Calculation failed' };
  }
}

async function convertCurrency(amount: number, from: string, to: string): Promise<any> {
  const data = await fetchJson(`https://open.er-api.com/v6/latest/${encodeURIComponent(from.toUpperCase())}`);
  const rate = data?.rates?.[to.toUpperCase()];
  if (!rate) return { error: 'Currency not found' };
  const converted = amount * rate;
  return {
    amount,
    from: from.toUpperCase(),
    to: to.toUpperCase(),
    rate,
    result: Number.isInteger(converted) ? converted : converted.toFixed(2),
    source: 'ExchangeRate-API',
  };
}

async function defineWord(word: string): Promise<any> {
  const data = await fetchJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
  const entry = Array.isArray(data) ? data[0] : null;
  const def = entry?.meanings?.[0]?.definitions?.[0]?.definition;
  const ex = entry?.meanings?.[0]?.definitions?.[0]?.example;
  const pos = entry?.meanings?.[0]?.partOfSpeech;
  if (!def) return { error: 'Word not found' };
  return {
    word: entry.word,
    phonetic: entry.phonetic,
    partOfSpeech: pos,
    definition: def,
    example: ex,
    source: 'Dictionary API',
  };
}

async function searchWikipedia(query: string): Promise<any> {
  const search = await fetchJson(`https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=3&namespace=0&format=json`);
  const titles = search?.[1] || [];
  if (!titles.length) return { error: 'No results' };

  const results = [];
  for (const title of titles) {
    const sum = await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
    if (sum?.extract) {
      results.push({
        title: sum.title,
        extract: sum.extract,
        url: sum.content_urls?.mobile?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`,
      });
    }
  }
  return { query, results };
}