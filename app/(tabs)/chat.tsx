/**
 * Pulse OS — Chat Screen
 * Streaming chat with attachments, actions, voice input, local/cloud AI.
 */

import {
  View, Text, FlatList, TextInput, Pressable, KeyboardAvoidingView,
  Platform, StyleSheet, SafeAreaView, Modal, ActivityIndicator,
  Image, TouchableWithoutFeedback
} from 'react-native';
import { useColors, TYPOGRAPHY, SPACING, RADIUS, SHADOWS } from '@/hooks/useTheme';
import { useStore } from '@/store';
import { runLocalAgent } from '@/services/llm';
import { streamGemini, completeGemini } from '@/services/llm';
import { speak, stopSpeaking, startListening, stopListening, ensureMic, haptic } from '@/services/voice';
import { uid } from '@/utils/id';
import { useEffect, useRef, useState, useCallback } from 'react';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { useNotifications } from '@/hooks/useNotifications';
import { Send, Mic, MicOff, Plus, X, Paperclip, Image as ImageIcon, FileText, Trash2, Copy, Share2, Globe, Zap, Cloud, Volume2, VolumeX, Settings, MessageSquare } from 'lucide-react-native';

const MAX_ATTACHMENT_SIZE = 15 * 1024 * 1024;

// ============================================================================
// SUB-COMPONENTS (moved outside to avoid hook issues)
// ============================================================================

function EmptyState({ profile, onQuickSend }: { profile: any; onQuickSend: (t: string) => void }) {
  const colors = useColors();
  const firstName = profile.name?.split(' ')[0] || '';
  return (
    <View style={styles.emptyWrap}>
      <View style={styles.emptyIcon}>
        <MessageSquare size={48} color={colors.accent} strokeWidth={1.5} />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>Hi{firstName ? `, ${firstName}` : ''}</Text>
      <Text style={[styles.emptySub, { color: colors.muted }]}>Ask anything, attach a file, or set a reminder.</Text>
      <View style={styles.suggestions}>
        {['Weather in Hyderabad', 'Search Amazon for headphones', 'Remind me at 6pm to call', 'Define serendipity', '100 USD to INR', 'Write a Python script'].map(ex => (
          <Pressable key={ex} onPress={() => onQuickSend(ex)} style={styles.suggestionPill}>
            <Text style={[styles.suggestionText, { color: colors.text }]}>{ex}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function RichText({ text, color, muted }: { text: string; color: string; muted: string }) {
  const parts = text.split(/(\*\*[^*\n]+\*\*)/g);
  return (
    <Text selectable style={{ color, fontSize: 15, lineHeight: 21 }}>
      {parts.map((p, i) => /^\*\*[^*]+\*\*$/.test(p) ? (
        <Text key={i} style={{ fontWeight: '700', color }}>{p.slice(2, -2)}</Text>
      ) : (
        p.replace(/^\s*[-•]\s+/gm, '• ').replace(/^#{1,6}\s+/gm, '')
      ))}
    </Text>
  );
}

function MessageBubble({ item, colors, onAction, onConfirmReminder, onCopy, onShare }: any) {
  const isUser = item.role === 'user';
  const [showActions, setShowActions] = useState(false);

  return (
    <View style={{ marginBottom: 10, alignItems: isUser ? 'flex-end' : 'flex-start' }}>
      <View style={[styles.bubble, isUser ? styles.userBubble : item.role === 'error' ? styles.errorBubble : styles.botBubble, { backgroundColor: isUser ? colors.accent : item.role === 'error' ? colors.danger + '20' : colors.surface, borderColor: colors.border }]}>
        {item.attachment?.type === 'image' && <Image source={{ uri: item.attachment.uri }} style={styles.msgImage} />}
        {item.attachment?.type === 'file' && (
          <View style={styles.fileChip}>
            <FileText size={12} color={colors.danger} strokeWidth={2} />
            <Text style={{ color: colors.text, fontSize: 12, marginLeft: 4 }}>{item.attachment.name}</Text>
          </View>
        )}
        {item.streaming && !item.text ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <ActivityIndicator size="small" color={colors.cyan} />
            <Text style={{ color: colors.muted, fontSize: 12 }}>Thinking…</Text>
          </View>
        ) : isUser ? (
          <Text selectable style={[styles.bubbleText, { color: colors.text }]}>{item.text}</Text>
        ) : (
          <RichText text={item.text} color={colors.text} muted={colors.muted} />
        )}

        {item.card?.type === 'reminder' && (
          <View style={[styles.reminderCard, { backgroundColor: colors.surface2, borderColor: colors.border }]}>
            <Text style={[styles.reminderTitle, { color: colors.text }]}>⏰ {item.card.data.title}</Text>
            {item.card.data.description && <Text style={[styles.mutedSmall, { color: colors.muted }]}>{item.card.data.description}</Text>}
            <Text style={[styles.mutedSmall, { color: colors.muted }]}>{new Date(item.card.data.when).toLocaleString('en-IN')}</Text>
            {item.card.status === 'pending' && (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <Pressable onPress={() => onConfirmReminder(item.id, item.card.data)} style={[styles.smallBtn, { backgroundColor: colors.good }]}>
                  <Text style={styles.smallBtnText}>Set</Text>
                </Pressable>
                <Pressable onPress={() => onAction(item.id)} style={styles.smallBtn}>
                  <Text style={styles.smallBtnText}>Cancel</Text>
                </Pressable>
              </View>
            )}
            {item.card.status === 'set' && <Text style={{ color: colors.good, fontSize: 12, marginTop: 6 }}>✓ Reminder set</Text>}
          </View>
        )}

        {item.sources && item.sources.length > 0 && (
          <View style={styles.sources}>
            {item.sources.slice(0, 3).map((s: any, i: number) => (
              <Pressable key={i} style={styles.sourceItem}>
                <Globe size={12} color={colors.muted} strokeWidth={1.5} />
                <Text style={[styles.sourceText, { color: colors.muted }]}>{s.title}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      {item.actions?.length && (
        <View style={styles.actionRow}>
          {item.actions.map((a: any, i: number) => (
            <Pressable key={i} onPress={() => onAction(a)} style={[styles.actionChip, { backgroundColor: colors.accent + '20', borderColor: colors.accent }]}>
              <Text style={[styles.actionText, { color: colors.text }]}>{a.label}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {!isUser && (
        <Pressable onPress={() => setShowActions(!showActions)} style={styles.messageActions}>
          {showActions && (
            <View style={styles.actionMenu}>
              <Pressable onPress={() => { onCopy(item.text); setShowActions(false); }} style={styles.actionMenuItem}>
                <Copy size={16} color={colors.text} strokeWidth={2} />
                <Text style={{ color: colors.text, marginLeft: 8 }}>Copy</Text>
              </Pressable>
              <Pressable onPress={() => { onShare(item.text); setShowActions(false); }} style={styles.actionMenuItem}>
                <Share2 size={16} color={colors.text} strokeWidth={2} />
                <Text style={{ color: colors.text, marginLeft: 8 }}>Share</Text>
              </Pressable>
            </View>
          )}
        </Pressable>
      )}
    </View>
  );
}

function ModelPickerLocal({ colors, onSelect }: { colors: any; onSelect: () => void }) {
  const { llm, downloadedModels, availableModels, setActiveModel, setLLMState } = useStore.getState();
  const { localLLM } = require('@/services/llm');

  const loadModel = async (model: any) => {
    setLLMState({ loaded: false, error: undefined });
    const success = await localLLM.loadModel(model);
    if (success) {
      setActiveModel(model.id);
      onSelect();
    }
  };

  return (
    <View style={styles.modelList}>
      <Text style={{ color: colors.muted, fontSize: 13, marginBottom: SPACING.sm, paddingHorizontal: SPACING.md }}>Downloaded</Text>
      {downloadedModels.length === 0 ? (
        <Text style={{ color: colors.muted, padding: SPACING.md, textAlign: 'center' }}>No models downloaded</Text>
      ) : (
        downloadedModels.map(model => (
          <Pressable key={model.id} onPress={() => loadModel(model)} style={[styles.modelItem, llm.modelId === model.id && styles.modelItemActive]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.modelName, { color: colors.text }]}>{model.name}</Text>
              <Text style={[styles.modelMeta, { color: colors.muted }]}>{model.size} • {model.parameters} • {model.contextLength.toLocaleString()} ctx</Text>
            </View>
            {llm.modelId === model.id ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ color: colors.good, fontSize: 11, fontWeight: '600' }}>Loaded</Text>
              </View>
            ) : (
              <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '600' }}>Load</Text>
            )}
          </Pressable>
        ))
      )}

      <Text style={{ color: colors.muted, fontSize: 13, marginTop: SPACING.lg, marginBottom: SPACING.sm, paddingHorizontal: SPACING.md }}>Available to Download</Text>
      {availableModels.filter(m => m.recommended && !downloadedModels.find(d => d.id === m.id)).map(model => (
        <Pressable key={model.id} onPress={() => loadModel(model)} style={styles.modelItem}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.modelName, { color: colors.text }]}>{model.name}</Text>
            <Text style={[styles.modelMeta, { color: colors.muted }]}>{model.size} • {model.parameters} • {model.tags.join(', ')}</Text>
          </View>
          <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '600' }}>Download</Text>
        </Pressable>
      ))}
    </View>
  );
}

function ModelPickerCloud({ colors, onSelect }: { colors: any; onSelect: () => void }) {
  const { settings, updateSettings } = useStore.getState();

  const models = [
    { id: 'gemini-1.5-flash-latest', name: 'Gemini 1.5 Flash', desc: 'Fast, efficient, great for chat' },
    { id: 'gemini-1.5-pro-latest', name: 'Gemini 1.5 Pro', desc: 'Most capable, complex reasoning' },
    { id: 'gemini-1.5-flash-8b-latest', name: 'Gemini 1.5 Flash 8B', desc: 'Ultra-fast, smaller model' },
    { id: 'gemini-flash-lite-latest', name: 'Gemini Flash Lite', desc: 'Lowest latency, basic tasks' },
  ];

  return (
    <View style={styles.modelList}>
      {models.map(model => (
        <Pressable key={model.id} onPress={() => { updateSettings({ model: model.id }); onSelect(); }} style={[styles.modelItem, settings.model === model.id && styles.modelItemActive]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.modelName, { color: colors.text }]}>{model.name}</Text>
            <Text style={[styles.modelMeta, { color: colors.muted }]}>{model.desc}</Text>
          </View>
          {settings.model === model.id && <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '600' }}>Active</Text>}
        </Pressable>
      ))}
    </View>
  );
}

// ============================================================================
// MAIN CHAT SCREEN
// ============================================================================

export default function ChatScreen() {
  const colors = useColors();
  const messages = useStore((s) => s.messages);
  const settings = useStore((s) => s.settings);
  const profile = useStore((s) => s.profile);
  const memories = useStore((s) => s.memories);
  const knowledge = useStore((s) => s.knowledge);
  const reminders = useStore((s) => s.reminders);
  const tasks = useStore((s) => s.tasks);
  const addMessage = useStore((s) => s.addMessage);
  const updateMessage = useStore((s) => s.updateMessage);
  const pendingAttachment = useStore((s) => s.pendingAttachment);
  const setPendingAttachment = useStore((s) => s.setPendingAttachment);
  const activeTab = useStore((s) => s.activeTab);
  const voice = useStore((s) => s.voice);
  const setVoiceState = useStore((s) => s.setVoiceState);
  const { scheduleReminder } = useNotifications();

  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [showAttach, setShowAttach] = useState(false);
  const [attachBusy, setAttachBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [showModelPicker, setShowModelPicker] = useState(false);
  const listRef = useRef<FlatList<any>>(null);
  const nearBottom = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const finalTranscript = useRef('');

  // Scroll to bottom on new messages
  useEffect(() => {
    if (nearBottom.current && messages.length) {
      listRef.current?.scrollToEnd({ animated: true });
    }
  }, [messages.length]);

  // Voice input handlers
  useEffect(() => {
    if (voice.owner !== 'chat') return;

    const onResult = (transcript: string, isFinal: boolean) => {
      setInput(transcript);
      if (isFinal) finalTranscript.current = transcript;
    };

    const onError = (error: string) => {
      if (error !== 'aborted' && error !== 'no-speech') {
        setNotice(error);
      }
    };

    const onEnd = () => {
      setVoiceState({ listening: false, owner: null });
      const t = finalTranscript.current.trim();
      finalTranscript.current = '';
      if (t) send(t);
    };

    if (voice.listening) {
      startListening('chat', settings.voiceLang, onResult, onError, onEnd, { silenceMs: 1500 });
    }

    return () => {
      stopListening('chat', true);
    };
  }, [voice.listening, settings.voiceLang]);

  const send = useCallback(async (override?: string) => {
    const raw = (override ?? input).trim();
    const att = pendingAttachment;
    if ((!raw && !att) || busy) return;

    stopSpeaking();
    setNotice('');
    setInput('');
    setPendingAttachment(undefined);
    nearBottom.current = true;

    const text = raw || (att?.type === 'image' ? 'What is in this image?' : 'Summarize this file.');
    const userMsg = { id: uid(), role: 'user' as const, text, ts: Date.now(), attachment: att || undefined };
    addMessage(userMsg);

    // Quick handoff to browser
    if (!att && /\b(handoff|in browser|search (amazon|flipkart|youtube|wikipedia|github)|find deals on|compare prices on)\b/i.test(text)) {
      const goal = text.replace(/^handoff:?\s*/i, '').trim();
      const replyText = `⚡ **Handoff launched**\nDriving browser for: _"${goal}"_`;
      addMessage({ id: uid(), role: 'assistant', text: replyText, ts: Date.now() });
      useStore.getState().setActiveTab('browser');
      useStore.getState().setBrowserState({ goal, status: 'running' });
      return;
    }

    // Local agent first (unless cloud mode)
    if (settings.agentMode === 'local') {
      const local = await runLocalAgent(text, {
        profile, memories, knowledge, reminders, tasks,
        history: messages, attachment: att ?? undefined, webEnabled: settings.webSearch !== 'off'
      }).catch(() => null);

      if (local?.text) {
        const actions = local.actions?.map(a => ({ ...a })) || [];
        if (local.card?.type === 'reminder') {
          addMessage({ id: uid(), role: 'assistant', text: local.text, ts: Date.now(), card: local.card });
        } else {
          addMessage({ id: uid(), role: 'assistant', text: local.text, ts: Date.now(), actions });
        }
        if (settings.voiceOn) speak(local.text, settings.voiceLang);
        return;
      }
    }

    // Cloud Gemini
    if (!settings.apiKey.trim()) {
      const fallback = await runLocalAgent(text, {
        profile, memories, knowledge, reminders, tasks,
        history: messages, attachment: att ?? undefined, webEnabled: settings.webSearch !== 'off'
      });
      addMessage({ id: uid(), role: 'assistant', text: fallback.text, ts: Date.now(), actions: fallback.actions });
      return;
    }

    const botId = uid();
    addMessage({ id: botId, role: 'assistant', text: '', ts: Date.now(), streaming: true });
    setBusy(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    const history = messages.slice(-20).map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text }]
    }));

    const knowledgeContext = knowledge.length
      ? 'User Knowledge:\n' + knowledge.slice(0, 3).map(k => `- ${k.title}: ${k.content}`).join('\n')
      : '';

    const memoryContext = memories.length
      ? 'Memory:\n' + memories.slice(0, 5).map(m => `- ${m.text}`).join('\n')
      : '';

    const system = `You are Pulse, a helpful assistant on Android (India, IST). Be concise, 1-3 sentences. Use markdown lightly. ${knowledgeContext} ${memoryContext}`.trim();

    try {
      let fullText = '';
      const search = settings.webSearch === 'on' || (settings.webSearch === 'auto' && !att);

      if (search) {
        await streamGemini(settings.apiKey, settings.model, system, [...history, { role: 'user', parts: [{ text }] }],
          (chunk) => {
            fullText = chunk;
            updateMessage(botId, { text: chunk });
          }, true
        );
      } else {
        const { text: result, sources } = await completeGemini(settings.apiKey, settings.model, system, [...history, { role: 'user', parts: [{ text }] }], false);
        fullText = result;
        updateMessage(botId, { text: result, sources });
      }

      updateMessage(botId, { streaming: false });
      if (!ctrl.signal.aborted && settings.voiceOn) speak(fullText, settings.voiceLang);

    } catch (e: any) {
      updateMessage(botId, { role: 'assistant', text: e.message || 'Request failed', streaming: false });
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }, [input, pendingAttachment, busy, settings, profile, memories, knowledge, reminders, tasks, messages, addMessage, updateMessage]);

  const onMic = async () => {
    if (voice.listening && voice.owner === 'chat') {
      stopListening('chat', true);
      return;
    }
    stopSpeaking();
    const ok = await ensureMic();
    if (!ok.ok) {
      setNotice(ok.message || 'Microphone unavailable');
      return;
    }
    setVoiceState({ listening: true, owner: 'chat', transcript: '' });
    haptic('light');
  };

  const attach = async (type: 'camera' | 'gallery' | 'document') => {
    setShowAttach(false);
    setAttachBusy(true);
    try {
      let result: any;
      if (type === 'camera') {
        result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8, base64: true });
      } else if (type === 'gallery') {
        result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, base64: true });
      } else {
        result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      }

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        if (asset.fileSize && asset.fileSize > MAX_ATTACHMENT_SIZE) {
          setNotice('File too large (max 15 MB)');
          return;
        }
        setPendingAttachment({
          id: uid(),
          type: asset.mimeType?.startsWith('image/') ? 'image' : 'file',
          name: asset.fileName || asset.uri.split('/').pop() || 'file',
          mime: asset.mimeType || 'application/octet-stream',
          size: asset.fileSize || 0,
          uri: asset.uri,
          data: asset.base64 || undefined,
        });
      }
    } catch (e: any) {
      setNotice(e.message || 'Failed to attach');
    } finally {
      setAttachBusy(false);
    }
  };

  const confirmReminder = async (msgId: string, draft: any) => {
    const notificationId = await scheduleReminder({ id: uid(), ...draft, created: Date.now(), done: false });
    updateMessage(msgId, { card: { ...draft, type: 'reminder', status: 'set' } });
  };

  const copyMessage = (text: string) => {
    haptic('light');
  };

  const shareMessage = (text: string) => {
    haptic('light');
  };

  const renderItem = ({ item }: { item: any }) => (
    <MessageBubble
      item={item}
      colors={colors}
      onAction={async (a: any) => {
        if (a.type === 'remind' && item.card) {
          await confirmReminder(item.id, item.card.data);
        }
      }}
      onConfirmReminder={confirmReminder}
      onCopy={copyMessage}
      onShare={shareMessage}
    />
  );

  const canSend = !busy && (input.trim() || pendingAttachment);

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={0}>
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={m => m.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        onScroll={e => { nearBottom.current = e.nativeEvent.contentOffset.y > e.nativeEvent.contentSize.height - e.nativeEvent.layoutMeasurement.height - 100; }}
        scrollEventThrottle={32}
        removeClippedSubviews
        initialNumToRender={12}
        maxToRenderPerBatch={8}
        windowSize={9}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<EmptyState profile={profile} onQuickSend={send} />}
      />

      {notice && (
        <View style={[styles.notice, { backgroundColor: colors.warn + '20', borderColor: colors.warn }]}>
          <Text style={{ color: colors.text }}>{notice}</Text>
        </View>
      )}

      {pendingAttachment && (
        <View style={[styles.attachBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {pendingAttachment.type === 'image' ? (
            <Image source={{ uri: pendingAttachment.uri }} style={styles.attachThumb} />
          ) : (
            <View style={styles.fileIcon}>
              <FileText size={18} color={colors.text} strokeWidth={2} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 14, fontWeight: '500' }}>{pendingAttachment.name}</Text>
            <Text style={{ color: colors.muted, fontSize: 11 }}>{(pendingAttachment.size / 1024).toFixed(1)} KB</Text>
          </View>
          <Pressable onPress={() => setPendingAttachment(null)}>
            <X size={20} color={colors.danger} strokeWidth={2.5} />
          </Pressable>
        </View>
      )}

      {/* Mode chips */}
      <View style={styles.chipRow}>
        <Pressable
          onPress={() => useStore.getState().updateSettings({ agentMode: settings.agentMode === 'local' ? 'cloud' : 'local' })}
          style={[styles.chip, settings.agentMode === 'local' && styles.chipActive]}
        >
          <Zap size={14} color={settings.agentMode === 'local' ? colors.accent : colors.text} strokeWidth={2} />
          <Text style={styles.chipText}>{settings.agentMode === 'local' ? '⚡ Local' : '☁️ Cloud'}</Text>
        </Pressable>
        <Pressable
          onPress={() => useStore.getState().updateSettings({ webSearch: settings.webSearch === 'auto' ? 'on' : settings.webSearch === 'on' ? 'off' : 'auto' })}
          style={[styles.chip, settings.webSearch === 'on' && styles.chipActive]}
        >
          <Globe size={14} color={settings.webSearch === 'on' ? colors.accent : colors.text} strokeWidth={2} />
          <Text style={styles.chipText}>🌐 {settings.webSearch === 'auto' ? 'Auto' : settings.webSearch === 'on' ? 'On' : 'Off'}</Text>
        </Pressable>
        <Pressable
          onPress={() => { if (settings.voiceOn) stopSpeaking(); useStore.getState().updateSettings({ voiceOn: !settings.voiceOn }); }}
          style={[styles.chip, settings.voiceOn && styles.chipActive]}
        >
          {settings.voiceOn ? <Volume2 size={14} color={colors.accent} strokeWidth={2} /> : <VolumeX size={14} color={colors.text} strokeWidth={2} />}
          <Text style={styles.chipText}>{settings.voiceOn ? '🔊 Read' : '🔇 Silent'}</Text>
        </Pressable>
        <Pressable onPress={() => setShowModelPicker(true)} style={styles.chip}>
          <Settings size={14} color={colors.text} strokeWidth={2} />
          <Text style={styles.chipText}>Model</Text>
        </Pressable>
      </View>

      <View style={styles.composer}>
        <Pressable onPress={() => setShowAttach(true)} disabled={attachBusy} style={styles.circleBtn}>
          {attachBusy ? <ActivityIndicator size="small" color={colors.text} /> : <Plus size={20} color={colors.text} strokeWidth={2.5} />}
        </Pressable>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder={voice.listening && voice.owner === 'chat' ? 'Listening…' : 'Message Pulse…'}
          placeholderTextColor={voice.listening ? colors.danger : colors.muted}
          style={[styles.composerInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
          multiline
          maxLength={4000}
        />
        <Pressable onPress={onMic} style={[styles.circleBtn, voice.listening && voice.owner === 'chat' && { borderColor: colors.danger, backgroundColor: colors.danger + '20' }]}>
          {voice.listening && voice.owner === 'chat' ? <MicOff size={20} color={colors.danger} strokeWidth={2.5} /> : <Mic size={20} color={colors.text} strokeWidth={2.5} />}
        </Pressable>
        {busy ? (
          <Pressable onPress={() => { abortRef.current?.abort(); stopSpeaking(); setBusy(false); }} style={[styles.sendBtn, { backgroundColor: colors.danger }]}>
            <X size={18} color="#fff" strokeWidth={3} />
          </Pressable>
        ) : (
          <Pressable onPress={() => send()} disabled={!canSend} style={[styles.sendBtn, !canSend && { opacity: 0.5 }]}>
            <Send size={18} color="#fff" strokeWidth={3} />
          </Pressable>
        )}
      </View>

      {/* Attach Modal */}
      <Modal visible={showAttach} animationType="slide" transparent onRequestClose={() => setShowAttach(false)}>
        <TouchableWithoutFeedback onPress={() => setShowAttach(false)}>
          <View style={styles.modalBackdrop}>
            <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>Attach (max 15 MB)</Text>
              <Pressable onPress={() => attach('camera')} style={styles.sheetRow}>
                <ImageIcon size={20} color={colors.text} strokeWidth={2} />
                <Text style={[styles.sheetRowText, { color: colors.text, marginLeft: SPACING.md }]}>Take photo</Text>
              </Pressable>
              <Pressable onPress={() => attach('gallery')} style={styles.sheetRow}>
                <ImageIcon size={20} color={colors.text} strokeWidth={2} />
                <Text style={[styles.sheetRowText, { color: colors.text, marginLeft: SPACING.md }]}>Photo library</Text>
              </Pressable>
              <Pressable onPress={() => attach('document')} style={styles.sheetRow}>
                <FileText size={20} color={colors.text} strokeWidth={2} />
                <Text style={[styles.sheetRowText, { color: colors.text, marginLeft: SPACING.md }]}>Document</Text>
              </Pressable>
              {messages.length > 0 && (
                <Pressable onPress={() => { stopSpeaking(); useStore.getState().clearMessages(); setShowAttach(false); }} style={[styles.sheetRow, { borderBottomWidth: 0 }]}>
                  <Trash2 size={20} color={colors.danger} strokeWidth={2} />
                  <Text style={[styles.sheetRowText, { color: colors.danger, marginLeft: SPACING.md }]}>New chat (clear)</Text>
                </Pressable>
              )}
            </View>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Model Picker Modal */}
      <Modal visible={showModelPicker} animationType="slide" transparent onRequestClose={() => setShowModelPicker(false)}>
        <TouchableWithoutFeedback onPress={() => setShowModelPicker(false)}>
          <View style={styles.modalBackdrop}>
            <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border, maxHeight: 400 }]}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>Select Model</Text>
              <View style={{ maxHeight: 300 }}>
                {settings.agentMode === 'local' ? (
                  <ModelPickerLocal colors={colors} onSelect={() => setShowModelPicker(false)} />
                ) : (
                  <ModelPickerCloud colors={colors} onSelect={() => setShowModelPicker(false)} />
                )}
              </View>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0A0E17' },
  listContent: { padding: 14, paddingBottom: 20, flexGrow: 1 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 16 },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#6366F120', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 26, fontWeight: '700', marginBottom: 8 },
  emptySub: { fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 20 },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  suggestionPill: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: '#1F293B', backgroundColor: '#182032' },
  suggestionText: { fontSize: 12, fontWeight: '500' },
  bubble: { maxWidth: '86%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
  userBubble: { borderBottomRightRadius: 4 },
  botBubble: { borderWidth: 1, borderBottomLeftRadius: 4 },
  errorBubble: { borderWidth: 1, borderBottomLeftRadius: 4 },
  bubbleText: { fontSize: 15, lineHeight: 21 },
  msgImage: { width: 200, height: 150, borderRadius: 10, marginBottom: 6 },
  fileChip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: 6, marginBottom: 6, maxWidth: 240 },
  reminderCard: { marginTop: 8, padding: 10, borderRadius: 12, borderWidth: 1 },
  reminderTitle: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  mutedSmall: { fontSize: 11, marginTop: 2 },
  smallBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, borderWidth: 1 },
  smallBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  sources: { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#1F293B' },
  sourceItem: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  sourceText: { fontSize: 11, fontWeight: '500' },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6, maxWidth: '92%' },
  actionChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1 },
  actionText: { fontSize: 12, fontWeight: '600' },
  notice: { marginHorizontal: 12, marginBottom: 6, padding: 10, borderRadius: 10, borderWidth: 1 },
  attachBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: 1 },
  attachThumb: { width: 44, height: 44, borderRadius: 8 },
  fileIcon: { width: 44, height: 44, borderRadius: 8, backgroundColor: '#182032', alignItems: 'center', justifyContent: 'center' },
  chipRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingTop: 6, flexWrap: 'wrap' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, borderWidth: 1, borderColor: '#1F293B', backgroundColor: '#182032' },
  chipActive: { borderColor: '#6366F1', backgroundColor: 'rgba(99,102,241,0.16)' },
  chipText: { fontSize: 11, fontWeight: '600' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 12, paddingVertical: 8, gap: 8, backgroundColor: '#0A0E17' },
  circleBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#1F293B', backgroundColor: '#111622' },
  composerInput: { flex: 1, minHeight: 40, maxHeight: 120, borderRadius: 20, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 9, fontSize: 15 },
  sendBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#6366F1' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#111622', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 4, borderTopWidth: 1 },
  sheetTitle: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#1F293B' },
  sheetRowText: { fontSize: 15, fontWeight: '500' },
  modelList: { paddingHorizontal: 4, gap: 2 },
  modelItem: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#1F293B', backgroundColor: '#182032', marginHorizontal: 4 },
  modelItemActive: { borderColor: '#6366F1', backgroundColor: 'rgba(99,102,241,0.16)' },
  modelName: { fontSize: 14, fontWeight: '600' },
  modelMeta: { fontSize: 11, marginTop: 2 },
  messageActions: { position: 'absolute', top: -8, right: -8, zIndex: 10 },
  actionMenu: { position: 'absolute', top: 28, right: 0, backgroundColor: '#111622', borderRadius: 8, borderWidth: 1, borderColor: '#1F293B', overflow: 'hidden' },
  actionMenuItem: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 8 },
});