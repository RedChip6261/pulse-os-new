/**
 * Pulse OS — Browser Screen
 * On-device WebView with automation, tabs, and computer use capabilities.
 */

import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, SafeAreaView, Platform, ActivityIndicator, Modal, TouchableWithoutFeedback } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { useColors, TYPOGRAPHY, SPACING, RADIUS, SHADOWS } from '@/hooks/useTheme';
import { useStore, useWebViewKey } from '@/store';
import { useEffect, useRef, useState, useCallback } from 'react';
import { browserService, QUICK_TASKS } from '@/services/browser';
import { Search, ChevronLeft, ChevronRight, RotateCw, Plus, X, Eye, EyeOff, Pin, PinOff, Volume2, VolumeX, Settings, Home, Zap, Globe, ArrowUpRight, Minimize, Maximize, RefreshCw } from 'lucide-react-native';

export default function BrowserScreen() {
  const colors = useColors();
  const computer = useStore((s) => s.browser);
  const browserTabs = useStore((s) => s.browserTabs);
  const activeBrowserTab = useStore((s) => s.activeBrowserTab);
  const webViewKey = useWebViewKey();
  const setWebViewKey = useStore((s) => s.setWebViewKey);
  const setComputerState = useStore((s) => s.setBrowserState);
  const setActiveBrowserTab = useStore((s) => s.setActiveBrowserTab);
  const addBrowserTab = useStore((s) => s.addBrowserTab);
  const removeBrowserTab = useStore((s) => s.removeBrowserTab);
  const updateBrowserTab = useStore((s) => s.updateBrowserTab);

  const webViewRef = useRef<WebView>(null);
  const [loading, setLoading] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  const [showTabs, setShowTabs] = useState(false);
  const [showQuickTasks, setShowQuickTasks] = useState(true);
  const [taskInput, setTaskInput] = useState('');
  const [showTaskInput, setShowTaskInput] = useState(false);

  // Set WebView ref for browser service
  useEffect(() => {
    browserService.setWebViewRef(webViewRef.current);
  }, []);

  // Load pending goal from chat handoff
  useEffect(() => {
    if (computer.goal && computer.status === 'running') {
      runLocalTask(computer.goal);
    }
  }, [computer.goal]);

  const runLocalTask = async (goal: string) => {
    setLoading(true);
    setComputerState({ status: 'running', goal, steps: [] });

    try {
      const result = await browserService.runTask(goal);
      if (result.success) {
        setComputerState({
          status: 'done',
          answer: result.answer,
          steps: [...computer.steps, { n: computer.steps.length + 1, action: 'done', detail: 'Task complete', ts: Date.now(), success: true }]
        });
      } else {
        setComputerState({ status: 'error', error: result.error });
      }
    } catch (e: any) {
      setComputerState({ status: 'error', error: e.message });
    } finally {
      setLoading(false);
    }
  };

  const onNavigationChange = (nav: any) => {
    if (nav.url) {
      updateBrowserTab(activeBrowserTab, { url: nav.url, title: nav.title || new URL(nav.url).hostname, lastActive: Date.now() });
      setComputerState({ url: nav.url, title: nav.title || new URL(nav.url).hostname });
    }
    if (nav.canGoBack !== undefined) setCanGoBack(nav.canGoBack);
    if (nav.canGoForward !== undefined) setCanGoForward(nav.canGoForward);
  };

  const onLoadStart = () => setLoading(true);
  const onLoadEnd = () => setLoading(false);

  const onMessage = (event: WebViewMessageEvent) => {
    browserService.handleMessage(event.nativeEvent.data);
  };

  const handleTaskSubmit = (e?: any) => {
    const text = e?.nativeEvent?.text || taskInput;
    if (text.trim()) {
      setComputerState({ goal: text.trim(), status: 'running' });
      setTaskInput('');
      setShowTaskInput(false);
    }
  };

  const quickTask = (task: string) => {
    setComputerState({ goal: task, status: 'running' });
  };

  const currentTab = browserTabs.find(t => t.id === activeBrowserTab) || browserTabs[0];

  const createNewTab = () => {
    const newId = Date.now();
    addBrowserTab({ title: 'New Tab', url: 'https://www.google.com', created: Date.now(), lastActive: Date.now() });
    setActiveBrowserTab(newId);
    setWebViewKey(webViewKey + 1);
    setShowTabs(false);
  };

  const closeTab = (id: number, e: React.SyntheticEvent) => {
    e.stopPropagation();
    if (browserTabs.length <= 1) return;
    removeBrowserTab(id);
  };

  const switchTab = (id: number) => {
    setActiveBrowserTab(id);
    setWebViewKey(webViewKey + 1);
    setShowTabs(false);
  };

  const togglePin = (id: number, e: React.SyntheticEvent) => {
    e.stopPropagation();
    const tab = browserTabs.find(t => t.id === id);
    if (tab) updateBrowserTab(id, { pinned: !tab.pinned });
  };

  const toggleMute = (id: number, e: React.SyntheticEvent) => {
    e.stopPropagation();
    const tab = browserTabs.find(t => t.id === id);
    if (tab) updateBrowserTab(id, { muted: !tab.muted });
  };

  const duplicateTab = (id: number, e: React.SyntheticEvent) => {
    e.stopPropagation();
    const tab = browserTabs.find(t => t.id === id);
    if (tab) {
      const newTab = { ...tab, id: Date.now(), title: `${tab.title} (copy)`, created: Date.now(), lastActive: Date.now() };
      addBrowserTab(newTab);
      setActiveBrowserTab(newTab.id);
    }
  };

  const speak = (text: string, lang: string) => {
    // Would use speech service
    const { speak: speakFn } = require('@/services/voice');
    speakFn(text, lang);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={[styles.statusDot, { backgroundColor: computer.status === 'running' ? colors.warn : computer.status === 'done' ? colors.good : computer.status === 'error' ? colors.danger : colors.muted }]} />
            <Text style={[styles.headerTitle, { color: colors.text }]}>Browser</Text>
            <Text style={[styles.headerStatus, { color: colors.muted }]}>{computer.status}</Text>
          </View>
          <View style={styles.headerRight}>
            <Pressable onPress={() => setShowTabs(!showTabs)} style={styles.tabsBtn}>
              <Text style={[styles.tabsBtnText, { color: colors.text }]}>{browserTabs.length}</Text>
              <Text style={[styles.tabsBtnText, { color: colors.muted, fontSize: 10 }]}>Tabs</Text>
            </Pressable>
            <Pressable onPress={createNewTab} style={styles.iconBtn}>
              <Plus size={20} color={colors.text} strokeWidth={2} />
            </Pressable>
          </View>
        </View>

        {/* Tabs Bar */}
        {showTabs && (
          <View style={styles.tabsBar}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsContainer}>
              {browserTabs.map(tab => (
                <Pressable key={tab.id} onPress={() => switchTab(tab.id)} style={[styles.tabChip, tab.id === activeBrowserTab && styles.tabChipActive, tab.pinned && styles.tabChipPinned]}>
                  {tab.pinned && <Pin size={12} color={colors.accent} strokeWidth={2} />}
                  <Text style={[styles.tabChipText, { color: tab.id === activeBrowserTab ? colors.accent : colors.text }]}>{tab.title}</Text>
                  <View style={styles.tabActions}>
                    <Pressable onPress={(e) => toggleMute(tab.id, e)} style={styles.tabActionBtn}>
                      {tab.muted ? <VolumeX size={14} color={colors.muted} strokeWidth={2} /> : <Volume2 size={14} color={colors.muted} strokeWidth={2} />}
                    </Pressable>
                    <Pressable onPress={(e) => togglePin(tab.id, e)} style={styles.tabActionBtn}>
                      {tab.pinned ? <PinOff size={14} color={colors.accent} strokeWidth={2} /> : <Pin size={14} color={colors.muted} strokeWidth={2} />}
                    </Pressable>
                    <Pressable onPress={(e) => duplicateTab(tab.id, e)} style={styles.tabActionBtn}>
                      <Maximize size={14} color={colors.muted} strokeWidth={2} />
                    </Pressable>
                    {browserTabs.length > 1 && (
                      <Pressable onPress={(e) => closeTab(tab.id, e)} style={styles.tabActionBtn}>
                        <X size={14} color={colors.danger} strokeWidth={2} />
                      </Pressable>
                    )}
                  </View>
                </Pressable>
              ))}
              <Pressable onPress={createNewTab} style={styles.tabChipNew}>
                <Plus size={20} color={colors.accent} strokeWidth={2} />
              </Pressable>
            </ScrollView>
          </View>
        )}

        {/* Task Input */}
        <View style={styles.card}>
          {showTaskInput ? (
            <View style={styles.taskInputExpanded}>
              <TextInput
                value={taskInput}
                onChangeText={setTaskInput}
                onSubmitEditing={handleTaskSubmit}
                placeholder='Describe the task: "Search Amazon for wireless headphones under 5000", "Open YouTube and find AI tutorials"'
                placeholderTextColor={colors.muted}
                style={[styles.taskInput, { backgroundColor: colors.surface2, borderColor: colors.border, color: colors.text }]}
                multiline
                maxLength={500}
                autoFocus
              />
              <View style={styles.taskButtons}>
                <Pressable onPress={handleTaskSubmit} disabled={loading || computer.status === 'running'} style={[styles.primaryBtn, { backgroundColor: colors.accent }, loading && { opacity: 0.5 }]}>
                  <Text style={styles.btnText}>{loading ? 'Working...' : computer.status === 'running' ? 'Running...' : 'Run Task'}</Text>
                </Pressable>
                <Pressable onPress={() => { setShowTaskInput(false); setTaskInput(''); }} style={styles.secondaryBtn}>
                  <Text style={styles.btnText}>Cancel</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable onPress={() => setShowTaskInput(true)} style={styles.taskInputCollapsed}>
              <Zap size={20} color={colors.accent} strokeWidth={2} />
              <Text style={[styles.taskInputPlaceholder, { color: colors.muted }]}>Describe a task for Pulse to do in the browser...</Text>
              <ChevronRight size={20} color={colors.muted} strokeWidth={2} />
            </Pressable>
          )}
        </View>

        {/* Quick Tasks */}
        {showQuickTasks && QUICK_TASKS.length > 0 && (
          <View style={styles.quickTasks}>
            {QUICK_TASKS.map(q => (
              <Pressable key={q.label} onPress={() => quickTask(q.task)} style={styles.quickChip}>
                <Text style={[styles.quickChipText, { color: colors.text }]}>{q.label}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {/* WebView */}
        <View style={styles.webviewContainer}>
          {loading && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator color={colors.accent} size="large" />
              <Text style={{ color: colors.text, marginTop: SPACING.md, fontSize: 14 }}>Loading...</Text>
            </View>
          )}
          <WebView
            ref={webViewRef}
            key={webViewKey}
            source={{ uri: currentTab?.url || 'https://www.google.com' }}
            onNavigationStateChange={onNavigationChange}
            onLoadStart={onLoadStart}
            onLoadEnd={onLoadEnd}
            onMessage={onMessage}
            style={{ flex: 1 }}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            allowsBackForwardNavigationGestures={true}
            mixedContentMode="always"
            androidLayerType="hardware"
            originWhitelist={['*']}
            userAgent={useStore.getState().settings.browserUserAgent}
            thirdPartyCookiesEnabled={false}
            allowsInlineMediaPlayback={true}
            mediaPlaybackRequiresUserAction={false}
          />
        </View>

        {/* Navigation Bar */}
        <View style={styles.navBar}>
          <Pressable onPress={() => webViewRef.current?.goBack?.()} disabled={!canGoBack} style={[styles.navBtn, !canGoBack && { opacity: 0.4 }]}>
            <ChevronLeft size={22} color={colors.text} strokeWidth={2.5} />
          </Pressable>
          <Pressable onPress={() => webViewRef.current?.goForward?.()} disabled={!canGoForward} style={[styles.navBtn, !canGoForward && { opacity: 0.4 }]}>
            <ChevronRight size={22} color={colors.text} strokeWidth={2.5} />
          </Pressable>
          <Pressable onPress={() => webViewRef.current?.reload()} style={styles.navBtn}>
            <RotateCw size={22} color={colors.text} strokeWidth={2.5} />
          </Pressable>
          <Pressable onPress={() => { webViewRef.current?.injectJavaScript(`window.location.href = "https://www.google.com"`); }} style={styles.navBtn}>
            <Home size={22} color={colors.text} strokeWidth={2.5} />
          </Pressable>
        </View>

        {/* Status / Answer */}
        {computer.status === 'done' && computer.answer && (
          <View style={[styles.answerCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.answerHeader}>
              <Text style={[styles.answerTitle, { color: colors.text }]}>Result</Text>
              <Pressable onPress={() => speak(computer.answer, useStore.getState().settings.voiceLang)}>
                <Volume2 size={18} color={colors.accent} strokeWidth={2} />
              </Pressable>
            </View>
            <Text style={[styles.answerText, { color: colors.text }]}>{computer.answer}</Text>
          </View>
        )}

        {computer.status === 'error' && computer.error && (
          <View style={[styles.answerCard, { backgroundColor: colors.danger + '20', borderColor: colors.danger }]}>
            <Text style={[styles.answerTitle, { color: colors.danger }]}>Error</Text>
            <Text style={[styles.answerText, { color: colors.text }]}>{computer.error}</Text>
            <Pressable onPress={() => setComputerState({ status: 'idle', error: undefined })} style={styles.retryBtn}>
              <Text style={styles.retryBtnText}>Try Again</Text>
            </Pressable>
          </View>
        )}

        {/* Steps */}
        {computer.steps.length > 0 && (
          <View style={[styles.stepsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.stepsHeader}>
              <Text style={[styles.stepsTitle, { color: colors.text }]}>Steps ({computer.steps.length})</Text>
              <Pressable onPress={() => { setComputerState({ steps: [] }); }} style={styles.clearStepsBtn}>
                <X size={14} color={colors.muted} strokeWidth={2} />
                <Text style={{ color: colors.muted, fontSize: 11 }}>Clear</Text>
              </Pressable>
            </View>
            {computer.steps.slice(-15).map(s => (
              <View key={s.n} style={styles.stepRow}>
                <View style={[
                  styles.stepDot,
                  { backgroundColor: s.success ? colors.good : colors.danger }
                ]} />
                <View style={styles.stepContent}>
                  <Text style={[styles.stepAction, { color: colors.accent }]}>{s.action}</Text>
                  <Text style={[styles.stepDetail, { color: colors.text }]}>{s.detail}</Text>
                  <Text style={[styles.stepTime, { color: colors.muted }]}>{new Date(s.ts).toLocaleTimeString()}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Floating Action Button for task input */}
      {!showTaskInput && (
        <Pressable onPress={() => setShowTaskInput(true)} style={styles.fab}>
          <Zap size={24} color="#fff" strokeWidth={2.5} />
        </Pressable>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: SPACING.md, gap: SPACING.md, paddingBottom: 100 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  headerTitle: { fontSize: 20, fontWeight: '800' },
  headerStatus: { fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  tabsBtn: { flexDirection: 'column', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.md, borderWidth: 1, borderColor: '#1F293B', backgroundColor: '#182032' },
  tabsBtnText: { fontSize: 11, fontWeight: '600' },
  iconBtn: { width: 40, height: 40, borderRadius: RADIUS.full, backgroundColor: '#182032', borderWidth: 1, borderColor: '#1F293B', alignItems: 'center', justifyContent: 'center' },
  tabsBar: { marginHorizontal: -SPACING.md },
  tabsContainer: { flexDirection: 'row', gap: SPACING.sm, paddingHorizontal: SPACING.md, paddingBottom: SPACING.sm },
  tabChip: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderRadius: RADIUS.full, borderWidth: 1, borderColor: '#1F293B', backgroundColor: '#182032', minWidth: 140, maxWidth: 200 },
  tabChipActive: { borderColor: '#6366F1', backgroundColor: 'rgba(99,102,241,0.16)' },
  tabChipPinned: { borderColor: '#F59E0B', backgroundColor: 'rgba(245,158,11,0.1)' },
  tabChipNew: { width: 44, height: 44, borderRadius: RADIUS.full, borderWidth: 1, borderColor: '#1F293B', backgroundColor: '#182032', alignItems: 'center', justifyContent: 'center' },
  tabChipText: { fontSize: 12, fontWeight: '600', flex: 1 },
  tabActions: { flexDirection: 'row', gap: 2 },
  tabActionBtn: { width: 28, height: 28, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: '#111622', borderRadius: RADIUS.xl, borderWidth: 1, borderColor: '#1F293B', padding: SPACING.md, gap: SPACING.md },
  taskInputExpanded: { gap: SPACING.md },
  taskInput: { borderRadius: RADIUS.md, borderWidth: 1, paddingHorizontal: SPACING.md, paddingVertical: SPACING.md, fontSize: 14, minHeight: 80 },
  taskInputCollapsed: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.md, backgroundColor: '#182032', borderRadius: RADIUS.md, borderWidth: 1, borderColor: '#1F293B' },
  taskInputPlaceholder: { flex: 1, fontSize: 14 },
  taskButtons: { flexDirection: 'row', gap: SPACING.sm },
  primaryBtn: { flex: 1, borderRadius: RADIUS.md, paddingVertical: SPACING.md, alignItems: 'center' },
  secondaryBtn: { flex: 1, borderRadius: RADIUS.md, paddingVertical: SPACING.md, alignItems: 'center', borderWidth: 1, borderColor: '#1F293B', backgroundColor: '#182032' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  quickTasks: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  quickChip: { paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, borderRadius: RADIUS.full, borderWidth: 1, borderColor: '#1F293B', backgroundColor: '#182032' },
  quickChipText: { fontSize: 12, fontWeight: '600' },
  webviewContainer: { height: 500, borderRadius: RADIUS.xl, overflow: 'hidden', borderWidth: 1, borderColor: '#1F293B', position: 'relative' },
  loadingOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(10,14,23,0.9)', zIndex: 10, gap: SPACING.md },
  navBar: { flexDirection: 'row', gap: SPACING.sm, paddingHorizontal: SPACING.md, paddingVertical: SPACING.md, backgroundColor: '#111622', borderRadius: RADIUS.lg, borderWidth: 1, borderColor: '#1F293B', marginTop: SPACING.sm },
  navBtn: { flex: 1, height: 44, borderRadius: RADIUS.md, backgroundColor: '#182032', borderWidth: 1, borderColor: '#1F293B', alignItems: 'center', justifyContent: 'center' },
  answerCard: { padding: SPACING.md, borderRadius: RADIUS.lg, borderWidth: 1, marginTop: SPACING.sm },
  answerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm },
  answerTitle: { fontSize: 15, fontWeight: '700' },
  answerText: { fontSize: 14, lineHeight: 22 },
  retryBtn: { marginTop: SPACING.md, paddingVertical: SPACING.sm, paddingHorizontal: SPACING.md, borderRadius: RADIUS.md, backgroundColor: '#EF4444', alignSelf: 'flex-start' },
  retryBtnText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  stepsCard: { padding: SPACING.md, borderRadius: RADIUS.lg, borderWidth: 1, marginTop: SPACING.sm },
  stepsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  stepsTitle: { fontSize: 15, fontWeight: '700' },
  clearStepsBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: SPACING.sm, paddingVertical: SPACING.xs, borderRadius: RADIUS.md, backgroundColor: '#182032', borderWidth: 1, borderColor: '#1F293B' },
  stepRow: { flexDirection: 'row', gap: SPACING.sm, paddingVertical: SPACING.xs, borderBottomWidth: 1, borderBottomColor: '#1F293B' },
  stepDot: { width: 8, height: 8, borderRadius: 4, marginTop: 6, flexShrink: 0 },
  stepContent: { flex: 1, minWidth: 0 },
  stepAction: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.3 },
  stepDetail: { fontSize: 13, marginTop: 2, lineHeight: 18 },
  stepTime: { fontSize: 10, marginTop: 2 },
  fab: { position: 'absolute', bottom: 90, right: SPACING.lg, width: 56, height: 56, borderRadius: 28, backgroundColor: '#6366F1', alignItems: 'center', justifyContent: 'center', ...SHADOWS.lg },
});