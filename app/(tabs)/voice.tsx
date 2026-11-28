/**
 * Pulse OS — Voice Screen
 * Hands-free continuous voice loop with visual orb and real-time transcript.
 */

import { View, Text, Pressable, StyleSheet, SafeAreaView, Animated, Easing } from 'react-native';
import { useColors, TYPOGRAPHY, SPACING, RADIUS, SHADOWS } from '@/hooks/useTheme';
import { useStore } from '@/store';
import { runLocalAgent } from '@/services/llm';
import { speak, stopSpeaking, startListening, stopListening, ensureMic, haptic } from '@/services/voice';
import { useNotifications } from '@/hooks/useNotifications';
import { uid } from '@/utils/id';
import { useEffect, useRef, useState, useCallback } from 'react';
import { Mic, MicOff, Volume2, VolumeX, Globe, Settings, Play, Pause, StopCircle, RotateCcw, Zap, Sparkles } from 'lucide-react-native';

const ORB_SIZE = 160;
const ORB_COLORS = {
  idle: '#6366F1',
  listening: '#EF4444',
  thinking: '#F59E0B',
  speaking: '#10B981',
  error: '#EF4444',
};

export default function VoiceScreen() {
  const colors = useColors();
  const settings = useStore((s) => s.settings);
  const profile = useStore((s) => s.profile);
  const memories = useStore((s) => s.memories);
  const knowledge = useStore((s) => s.knowledge);
  const reminders = useStore((s) => s.reminders);
  const tasks = useStore((s) => s.tasks);
  const voice = useStore((s) => s.voice);
  const setVoiceState = useStore((s) => s.setVoiceState);
  const activeTab = useStore((s) => s.activeTab);
  const addMessage = useStore((s) => s.addMessage);
  const { scheduleReminder } = useNotifications();

  const [state, setState] = useState<'idle' | 'listening' | 'thinking' | 'speaking' | 'error'>('idle');
  const [lastReply, setLastReply] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showLangPicker, setShowLangPicker] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const listeningAnim = useRef(new Animated.Value(0)).current;
  const orbitAnim = useRef(new Animated.Value(0)).current;
  const genRef = useRef(0);
  const continuous = useRef(false);

  // Auto-start when tab becomes active
  useEffect(() => {
    if (activeTab === 'voice') {
      continuous.current = true;
      startLoop();
    } else {
      continuous.current = false;
      stopListening('voice', true);
      stopSpeaking();
      setState('idle');
      setError(null);
    }
    return () => {
      continuous.current = false;
    };
  }, [activeTab]);

  const startLoop = async () => {
    if (!continuous.current) return;
    const ok = await ensureMic();
    if (!ok.ok) {
      setState('error');
      setError(ok.message || 'Mic unavailable');
      return;
    }
    listen();
  };

  const listen = () => {
    if (!continuous.current) return;
    setState('listening');
    setError(null);
    haptic('light');

    const thisGen = ++genRef.current;
    finalTranscript.current = '';

    const onResult = (transcript: string, isFinal: boolean) => {
      if (thisGen !== genRef.current) return;
      finalTranscript.current = transcript;
      setVoiceState({ transcript, partialTranscript: transcript });
    };

    const onError = (err: string) => {
      if (thisGen !== genRef.current) return;
      if (err !== 'aborted' && err !== 'no-speech') {
        setError(err);
        setState('error');
        setTimeout(() => continuous.current && listen(), 2000);
      } else if (continuous.current) {
        listen(); // Retry on silence
      }
    };

    const onEnd = async () => {
      if (thisGen !== genRef.current) return;
      const text = finalTranscript.current.trim();
      finalTranscript.current = '';
      setVoiceState({ transcript: '', partialTranscript: '' });
      if (text) {
        await process(text);
      } else if (continuous.current) {
        listen();
      }
    };

    startListening('voice', settings.voiceLang, onResult, onError, onEnd, { silenceMs: 1500, continuous: false });
  };

  const process = async (text: string) => {
    if (!continuous.current) return;
    setState('thinking');
    setError(null);

    try {
      const result = await runLocalAgent(text, {
        profile, memories, knowledge, reminders, tasks,
        history: [], attachment: undefined, webEnabled: settings.webSearch !== 'off'
      });

      if (result.card?.type === 'reminder') {
        await scheduleReminder({ id: uid(), ...result.card.data, created: Date.now(), done: false });
        speak(`Reminder set for ${result.card.data.title}`, settings.voiceLang, { onDone: () => continuous.current && listen() });
        return;
      }

      if (result.text) {
        setLastReply(result.text);
        setState('speaking');
        speak(result.text, settings.voiceLang, {
          onDone: () => continuous.current && listen(),
          onStopped: () => continuous.current && listen(),
        });
      } else if (continuous.current) {
        listen();
      }
    } catch (e: any) {
      setError(e.message);
      setState('error');
      setTimeout(() => continuous.current && listen(), 2000);
    }
  };

  const onPressOrb = () => {
    if (state === 'speaking') {
      stopSpeaking();
      setState('thinking');
      genRef.current++;
    } else if (state === 'listening') {
      stopListening('voice', true);
      genRef.current++;
      setState('thinking');
    } else if (state === 'idle' || state === 'error') {
      startLoop();
    }
    haptic('medium');
  };

  const stopAll = () => {
    continuous.current = false;
    stopListening('voice', true);
    stopSpeaking();
    setState('idle');
    setError(null);
    genRef.current++;
  };

  // Animations
  useEffect(() => {
    if (state === 'listening') {
      Animated.loop(
        Animated.timing(listeningAnim, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ).start();
      Animated.loop(
        Animated.timing(scaleAnim, { toValue: 1.1, duration: 600, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ).start();
      Animated.loop(
        Animated.timing(orbitAnim, { toValue: 1, duration: 8000, easing: Easing.linear, useNativeDriver: true })
      ).start();
    } else {
      listeningAnim.stopAnimation();
      listeningAnim.setValue(0);
      orbitAnim.stopAnimation();
      orbitAnim.setValue(0);
      Animated.timing(scaleAnim, { toValue: state === 'speaking' ? 1.05 : 1, duration: 300, useNativeDriver: true }).start();
    }
  }, [state]);

  useEffect(() => {
    if (state === 'speaking') {
      Animated.loop(
        Animated.timing(pulseAnim, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ).start();
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(0);
    }
  }, [state]);

  useEffect(() => {
    if (state === 'thinking') {
      Animated.loop(
        Animated.timing(scaleAnim, { toValue: 1.08, duration: 800, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ).start();
    }
  }, [state]);

  const orbStyle = {
    transform: [
      { scale: scaleAnim },
      { scale: pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
    ],
    backgroundColor: ORB_COLORS[state],
    shadowColor: ORB_COLORS[state],
    shadowOpacity: 0.5,
    shadowRadius: 30,
    elevation: 15,
  };

  const waveStyle = (delay: number) => ({
    position: 'absolute' as const,
    top: -30,
    left: -30,
    right: -30,
    bottom: -30,
    borderRadius: (ORB_SIZE + 60) / 2,
    borderWidth: 2,
    borderColor: ORB_COLORS[state],
    opacity: listeningAnim.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
    transform: [{ scale: listeningAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }],
  });

  const orbitStyle = (index: number) => ({
    position: 'absolute' as const,
    top: -50,
    left: -50,
    right: -50,
    bottom: -50,
    borderRadius: (ORB_SIZE + 100) / 2,
    borderWidth: 1,
    borderColor: ORB_COLORS[state],
    opacity: orbitAnim.interpolate({
      inputRange: [0, 0.25, 0.5, 0.75, 1],
      outputRange: [0.1, 0.3, 0.1, 0.3, 0.1],
    }),
    transform: [
      { rotate: orbitAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
      { scale: 1 },
    ],
  });

  const firstName = profile.name?.split(' ')[0] || '';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={[styles.title, { color: colors.text }]}>Hands-Free</Text>
          <Text style={[styles.subtitle, { color: colors.muted }]}>{greeting}{firstName ? `, ${firstName}` : ''}</Text>
        </View>
        <View style={styles.headerRight}>
          <Pressable onPress={() => setShowLangPicker(true)} style={styles.iconBtn}>
            <Globe size={20} color={colors.text} strokeWidth={2} />
          </Pressable>
          <Pressable onPress={() => setShowSettings(true)} style={styles.iconBtn}>
            <Settings size={20} color={colors.text} strokeWidth={2} />
          </Pressable>
        </View>
      </View>

      <View style={styles.center}>
        <Animated.View style={[styles.orb, orbStyle]}>
          {/* Orbit rings */}
          <Animated.View style={orbitStyle(0)} />
          <Animated.View style={orbitStyle(1)} />
          <Animated.View style={orbitStyle(2)} />

          {/* Listening waves */}
          {state === 'listening' && (
            <>
              <Animated.View style={waveStyle(0)} />
              <Animated.View style={waveStyle(150)} />
              <Animated.View style={waveStyle(300)} />
            </>
          )}

          <View style={styles.orbContent}>
            <Animated.View style={styles.orbIconWrapper}>
              {state === 'listening' && <Mic size={48} color="#fff" strokeWidth={2.5} />}
              {state === 'thinking' && <Zap size={48} color="#fff" strokeWidth={2.5} />}
              {state === 'speaking' && <Volume2 size={48} color="#fff" strokeWidth={2.5} />}
              {state === 'error' && <Sparkles size={48} color="#fff" strokeWidth={2.5} />}
              {state === 'idle' && <Play size={48} color="#fff" strokeWidth={2.5} />}
            </Animated.View>
            <Text style={[styles.orbLabel, { color: '#fff' }]}>
              {state === 'idle' ? 'Tap to start' : state === 'listening' ? 'Listening…' : state === 'thinking' ? 'Thinking…' : state === 'speaking' ? 'Speaking…' : 'Error'}
            </Text>
            {voice.partialTranscript && state === 'listening' && (
              <Text style={[styles.partialTranscript, { color: 'rgba(255,255,255,0.8)' }]}>{voice.partialTranscript}</Text>
            )}
          </View>
        </Animated.View>

        {error && (
          <View style={[styles.errorBox, { backgroundColor: colors.danger + '20', borderColor: colors.danger }]}>
            <Text style={{ color: colors.danger, fontSize: 13, textAlign: 'center', marginBottom: 10 }}>{error}</Text>
            <View style={styles.errorActions}>
              <Pressable onPress={startLoop} style={[styles.actionBtn, { backgroundColor: colors.accent }]}>
                <RotateCcw size={16} color="#fff" strokeWidth={2} />
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '600', marginLeft: 6 }}>Retry</Text>
              </Pressable>
              <Pressable onPress={stopAll} style={styles.actionBtn}>
                <StopCircle size={16} color={colors.text} strokeWidth={2} />
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600', marginLeft: 6 }}>Stop</Text>
              </Pressable>
            </View>
          </View>
        )}

        {lastReply && state !== 'listening' && (
          <View style={[styles.replyBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.replyHeader}>
              <Text style={[styles.replyLabel, { color: colors.muted }]}>Last reply</Text>
              <Pressable onPress={() => speak(lastReply, settings.voiceLang)}>
                <Volume2 size={16} color={colors.accent} strokeWidth={2} />
              </Pressable>
            </View>
            <Text style={[styles.replyText, { color: colors.text }]}>{lastReply}</Text>
          </View>
        )}

        <View style={[styles.hintBox, { backgroundColor: colors.surface2, borderColor: colors.border }]}>
          <Text style={{ color: colors.muted, fontSize: 13, textAlign: 'center', lineHeight: 20 }}>
            Try saying: "Weather in Mumbai", "Remind me at 6pm to call", "Open YouTube", "Define serendipity", "100 USD to INR"
          </Text>
        </View>

        <View style={styles.statusBar}>
          <StatusItem icon={Mic} label="Mic" value={voice.listening ? 'Active' : 'Idle'} active={voice.listening} color={colors.cyan} />
          <StatusItem icon={Volume2} label="TTS" value={state === 'speaking' ? 'Speaking' : 'Ready'} active={state === 'speaking'} color={colors.good} />
          <StatusItem icon={Zap} label="LLM" value={useStore.getState().llm.loaded ? 'Local' : 'Cloud'} active={useStore.getState().llm.loaded} color={colors.purple} />
          <StatusItem icon={Globe} label="Web" value={settings.webSearch === 'on' ? 'On' : settings.webSearch === 'auto' ? 'Auto' : 'Off'} active={settings.webSearch !== 'off'} color={colors.orange} />
        </View>
      </View>

      <View style={styles.langRow}>
        <Text style={[styles.langLabel, { color: colors.muted }]}>Language</Text>
        <Pressable onPress={() => useStore.getState().updateSettings({ voiceLang: settings.voiceLang === 'auto' ? 'en-IN' : settings.voiceLang === 'en-IN' ? 'te-IN' : settings.voiceLang === 'te-IN' ? 'hi-IN' : 'auto' })} style={[styles.langChip, settings.voiceLang === 'auto' && styles.langChipActive]}>
          <Text style={styles.langChipText}>Auto</Text>
        </Pressable>
        <Pressable onPress={() => useStore.getState().updateSettings({ voiceLang: 'en-IN' })} style={[styles.langChip, settings.voiceLang === 'en-IN' && styles.langChipActive]}>
          <Text style={styles.langChipText}>English</Text>
        </Pressable>
        <Pressable onPress={() => useStore.getState().updateSettings({ voiceLang: 'te-IN' })} style={[styles.langChip, settings.voiceLang === 'te-IN' && styles.langChipActive]}>
          <Text style={styles.langChipText}>Telugu</Text>
        </Pressable>
        <Pressable onPress={() => useStore.getState().updateSettings({ voiceLang: 'hi-IN' })} style={[styles.langChip, settings.voiceLang === 'hi-IN' && styles.langChipActive]}>
          <Text style={styles.langChipText}>Hindi</Text>
        </Pressable>
      </View>

      {/* Language Picker Modal */}
      <Modal visible={showLangPicker} animationType="slide" transparent onRequestClose={() => setShowLangPicker(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>Speech Language</Text>
            {['auto', 'en-IN', 'te-IN', 'hi-IN'].map(lang => (
              <Pressable key={lang} onPress={() => { useStore.getState().updateSettings({ voiceLang: lang as any }); setShowLangPicker(false); }} style={[styles.sheetRow, settings.voiceLang === lang && { backgroundColor: colors.accent + '15' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sheetRowText, { color: colors.text }]}>{lang === 'auto' ? 'Auto-detect' : lang === 'en-IN' ? 'English (India)' : lang === 'te-IN' ? 'Telugu' : 'Hindi'}</Text>
                </View>
                {settings.voiceLang === lang && <Text style={{ color: colors.accent, fontWeight: '700' }}>✓</Text>}
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>

      {/* Settings Modal */}
      <Modal visible={showSettings} animationType="slide" transparent onRequestClose={() => setShowSettings(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border, maxHeight: 400 }]}>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>Voice Settings</Text>
            <SettingsItem title="Continuous Listening" subtitle="Keep listening after each response" value={settings.continuousListening} onToggle={() => useStore.getState().updateSettings({ continuousListening: !settings.continuousListening })} />
            <SettingsItem title="Wake Word" subtitle="Say 'Hey Pulse' to activate" value={settings.wakeWordEnabled} onToggle={() => useStore.getState().updateSettings({ wakeWordEnabled: !settings.wakeWordEnabled })} disabled />
            <SettingsItem title="Haptics" subtitle="Vibration feedback" value={settings.haptics} onToggle={() => useStore.getState().updateSettings({ haptics: !settings.haptics })} />
            <SettingsItem title="Auto-read Responses" subtitle="Speak responses automatically" value={settings.voiceOn} onToggle={() => useStore.getState().updateSettings({ voiceOn: !settings.voiceOn })} />
            <View style={{ marginTop: SPACING.md, paddingTop: SPACING.md, borderTopWidth: 1, borderTopColor: colors.border }}>
              <Text style={{ color: colors.muted, fontSize: 12 }}>Speech Speed: {settings.voiceSpeed.toFixed(2)}x</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
                <Text style={{ color: colors.muted, fontSize: 12 }}>0.5x</Text>
                <View style={{ flex: 1, height: 4, backgroundColor: colors.surface3, borderRadius: 2 }}>
                  <View style={{ width: `${(settings.voiceSpeed - 0.5) / 1.5 * 100}%`, height: 4, backgroundColor: colors.accent, borderRadius: 2 }} />
                </View>
                <Text style={{ color: colors.muted, fontSize: 12 }}>2.0x</Text>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function StatusItem({ icon: Icon, label, value, active, color }: { icon: any; label: string; value: string; active: boolean; color: string }) {
  const colors = useColors();
  return (
    <View style={styles.statusItem}>
      <View style={[
        styles.statusDot,
        { backgroundColor: active ? color : colors.muted, shadowColor: active ? color : 'transparent', shadowOpacity: active ? 0.5 : 0, shadowRadius: active ? 8 : 0, elevation: active ? 4 : 0 }
      ]} />
      <Text style={[styles.statusLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.statusValue, { color: active ? color : colors.text }]}>{value}</Text>
    </View>
  );
}

function SettingsItem({ title, subtitle, value, onToggle, disabled }: { title: string; subtitle: string; value: boolean; onToggle: () => void; disabled?: boolean }) {
  const colors = useColors();
  return (
    <Pressable onPress={onToggle} disabled={disabled} style={styles.settingsRow}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontSize: 15, fontWeight: '500' }}>{title}</Text>
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{subtitle}</Text>
      </View>
      <View style={{
        width: 48, height: 28, borderRadius: 14,
        backgroundColor: value ? colors.accent : colors.surface3,
        borderWidth: 1, borderColor: value ? colors.accent : colors.border,
        justifyContent: 'center', paddingHorizontal: 2
      }}>
        <Animated.View
          style={{
            width: 24, height: 24, borderRadius: 12,
            backgroundColor: '#fff',
            transform: [{ translateX: value ? 20 : 0 }],
          }}
        />
      </View>
    </Pressable>
  );
}

let finalTranscript = { current: '' };

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, borderBottomWidth: 1, borderBottomColor: '#1F293B' },
  headerLeft: { flex: 1 },
  headerRight: { flexDirection: 'row', gap: SPACING.sm },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5, marginBottom: 2 },
  subtitle: { fontSize: 13, fontWeight: '500' },
  iconBtn: { width: 40, height: 40, borderRadius: RADIUS.full, backgroundColor: '#182032', borderWidth: 1, borderColor: '#1F293B', alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACING.lg },
  orb: { width: ORB_SIZE, height: ORB_SIZE, borderRadius: ORB_SIZE / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  orbContent: { alignItems: 'center', zIndex: 10, gap: 8 },
  orbIconWrapper: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  orbLabel: { fontSize: 16, fontWeight: '600', textAlign: 'center', textTransform: 'capitalize' },
  partialTranscript: { fontSize: 14, fontStyle: 'italic', textAlign: 'center', maxWidth: '80%' },
  errorBox: { marginTop: SPACING.lg, padding: SPACING.lg, borderRadius: RADIUS.lg, borderWidth: 1, width: '100%', maxWidth: 320, alignItems: 'center', gap: SPACING.md },
  errorActions: { flexDirection: 'row', gap: SPACING.md },
  actionBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm, borderRadius: RADIUS.md },
  replyBox: { marginTop: SPACING.lg, padding: SPACING.lg, borderRadius: RADIUS.lg, borderWidth: 1, width: '100%', maxWidth: 320 },
  replyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm },
  replyLabel: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  replyText: { fontSize: 14, lineHeight: 22 },
  hintBox: { marginTop: SPACING.md, padding: SPACING.md, borderRadius: RADIUS.lg, borderWidth: 1, width: '100%', maxWidth: 320 },
  statusBar: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingVertical: SPACING.md, marginTop: SPACING.lg, width: '100%', maxWidth: 360 },
  statusItem: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusLabel: { fontSize: 10, fontWeight: '600', marginLeft: 4 },
  statusValue: { fontSize: 11, fontWeight: '500', marginLeft: 4 },
  langRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingHorizontal: SPACING.lg, paddingBottom: SPACING.lg },
  langLabel: { fontSize: 12, fontWeight: '600', marginRight: SPACING.sm },
  langChip: { paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, borderRadius: RADIUS.full, borderWidth: 1, borderColor: '#1F293B', backgroundColor: '#182032' },
  langChipActive: { borderColor: '#6366F1', backgroundColor: 'rgba(99,102,241,0.16)' },
  langChipText: { fontSize: 11, fontWeight: '600' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#111622', borderTopLeftRadius: RADIUS.xxl, borderTopRightRadius: RADIUS.xxl, padding: SPACING.lg, gap: SPACING.xs, borderTopWidth: 1 },
  sheetTitle: { fontSize: 16, fontWeight: '700', marginBottom: SPACING.sm },
  sheetRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: SPACING.md, borderBottomWidth: 1, borderBottomColor: '#1F293B' },
  sheetRowText: { fontSize: 15, fontWeight: '500' },
  settingsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: SPACING.md, borderBottomWidth: 1, borderBottomColor: '#1F293B' },
});