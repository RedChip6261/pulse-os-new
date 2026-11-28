/**
 * Pulse OS — Settings Screen
 * Comprehensive settings for all features.
 */

import { View, Text, Pressable, ScrollView, StyleSheet, SafeAreaView, Switch, TextInput, Modal, Alert, Platform } from 'react-native';
import { useColors, TYPOGRAPHY, SPACING, RADIUS, SHADOWS } from '@/hooks/useTheme';
import { useStore } from '@/store';
import { useEffect, useState } from 'react';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { localLLM, MODEL_CATALOG } from '@/services/llm';
import { exportToFile, shareExport, importFromFile, clearAllData, getStorageInfo, optimizeStorage } from '@/services/storage';
import { uid } from '@/utils/id';
import * as DocumentPicker from 'expo-document-picker';
import { ChevronRight, ChevronDown, ChevronUp, Download, Trash2, Upload, DownloadCloud, Settings as SettingsIcon, User, Bell, Mic, Globe, Zap, Brain, HardDrive, Shield, Moon, Sun, Monitor, Palette, Languages, Key, Wifi, WifiOff, Database, RefreshCw, Info, AlertCircle, CheckCircle, XCircle, HelpCircle, ExternalLink, Github, Mail, Twitter, Heart, Phone, MapPin, FileText, BookOpen, Target, X, Zap as ZapIcon, Sparkles, Minimize, Maximize, RotateCw, Home, ArrowUpRight, Volume2, VolumeX, Eye, EyeOff, Pin, PinOff, Plus, Search } from 'lucide-react-native';
import { ActivityIndicator } from 'react-native';

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: SPACING.md, paddingTop: SPACING.md, gap: SPACING.lg, paddingBottom: 40 },
  header: { paddingVertical: SPACING.md },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  headerTitle: { fontSize: 24, fontWeight: '800' },
  section: { backgroundColor: '#111622', borderRadius: RADIUS.xl, borderWidth: 2, overflow: 'hidden' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: SPACING.md },
  sectionIconWrapper: { width: 36, height: 36, borderRadius: RADIUS.md, backgroundColor: color => color + '20', alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 17, fontWeight: '700', flex: 1, marginLeft: SPACING.md },
  sectionContent: { paddingHorizontal: SPACING.md, paddingBottom: SPACING.md, gap: 0 },
  settingItem: { paddingVertical: SPACING.sm, borderBottomWidth: 1, borderBottomColor: '#1F293B' },
  divider: { height: 1, marginHorizontal: SPACING.md },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: SPACING.sm },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  textInput: { fontSize: 15, paddingVertical: SPACING.xs },
  sliderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.md },
  actionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: SPACING.sm, borderBottomWidth: 1, borderBottomColor: '#1F293B' },
  actionIconWrapper: { width: 36, height: 36, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  storageInfo: { flexDirection: 'row', gap: SPACING.lg, paddingVertical: SPACING.sm },
  modelList: { paddingHorizontal: SPACING.xs },
  modelItem: { flexDirection: 'row', alignItems: 'center', padding: SPACING.md, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: '#1F293B', backgroundColor: '#182032', marginHorizontal: SPACING.xs, marginVertical: SPACING.xs },
  modelItemActive: { borderColor: '#6366F1', backgroundColor: 'rgba(99,102,241,0.16)' },
  modelName: { fontSize: 14, fontWeight: '600' },
  modelMeta: { fontSize: 11, marginTop: 2 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#111622', borderTopLeftRadius: RADIUS.xxl, borderTopRightRadius: RADIUS.xxl, padding: SPACING.lg, gap: SPACING.md, borderTopWidth: 1 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  sheetTitle: { fontSize: 18, fontWeight: '700' },
  aboutCard: { alignItems: 'center', paddingVertical: SPACING.xl },
  aboutIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#6366F120', alignItems: 'center', justifyContent: 'center' },
  aboutLinks: { flexDirection: 'row', gap: SPACING.xl, marginTop: SPACING.lg },
  aboutLink: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderRadius: RADIUS.md, backgroundColor: '#182032', borderWidth: 1, borderColor: '#1F293B' },
  profileAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#6366F1', alignItems: 'center', justifyContent: 'center' },
  profileInitial: { fontSize: 18, fontWeight: '700', color: '#fff' },
  profileInput: { borderWidth: 1, borderColor: '#1F293B', borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, fontSize: 15, color: '#fff', backgroundColor: '#182032', marginTop: SPACING.xs },
});

export default function SettingsScreen() {
  const colors = useColors();
  const settings = useStore((s) => s.settings);
  const profile = useStore((s) => s.profile);
  const updateSettings = useStore((s) => s.updateSettings);
  const updateProfile = useStore((s) => s.updateProfile);
  const llm = useStore((s) => s.llm);
  const downloadedModels = useStore((s) => s.downloadedModels);
  const availableModels = useStore((s) => s.availableModels);
  const setActiveModel = useStore((s) => s.setActiveModel);
  const addDownloadedModel = useStore((s) => s.addDownloadedModel);
  const removeDownloadedModel = useStore((s) => s.removeDownloadedModel);
  const clearMessages = useStore((s) => s.clearMessages);
  const clearMemories = useStore((s) => s.clearMemories);
  const clearKnowledge = useStore((s) => s.clearKnowledge);
  const clearReminders = useStore((s) => s.clearReminders);
  const clearTasks = useStore((s) => s.clearTasks);
  const notifications = useStore((s) => s.notifications);
  const messages = useStore((s) => s.messages);
  const memories = useStore((s) => s.memories);
  const knowledge = useStore((s) => s.knowledge);
  const reminders = useStore((s) => s.reminders);
  const tasks = useStore((s) => s.tasks);

  const [showModelManager, setShowModelManager] = useState(false);
  const [showExportImport, setShowExportImport] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [storageInfo, setStorageInfo] = useState<any>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [systemPrompt, setSystemPrompt] = useState(settings.systemPrompt);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    ai: true,
    voice: true,
    features: true,
    browser: true,
    privacy: true,
    data: true,
    about: false,
  });

  useEffect(() => {
    loadStorageInfo();
  }, []);

  const loadStorageInfo = async () => {
    const info = await getStorageInfo();
    setStorageInfo(info);
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const handleApiKeyChange = (text: string) => {
    setApiKey(text);
    updateSettings({ apiKey: text });
  };

  const handleSystemPromptChange = (text: string) => {
    setSystemPrompt(text);
    updateSettings({ systemPrompt: text });
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await shareExport();
    } catch (e) {
      Alert.alert('Export Failed', 'Could not share export file');
    }
    setExporting(false);
  };

  const handleImport = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
      if (!result.canceled && result.assets?.[0]) {
        setImporting(true);
        await importFromFile(result.assets[0].uri);
        Alert.alert('Import Successful', 'Data has been imported');
        loadStorageInfo();
        setImporting(false);
      }
    } catch (e) {
      Alert.alert('Import Failed', 'Could not import file');
      setImporting(false);
    }
  };

  const handleClearAll = () => {
    Alert.alert(
      'Clear All Data?',
      'This will delete all messages, memories, notes, reminders, workflows, and settings. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear Everything', style: 'destructive', onPress: async () => {
          await clearAllData();
          Alert.alert('Done', 'All data cleared');
          loadStorageInfo();
        }},
      ]
    );
  };

  const handleOptimize = async () => {
    setOptimizing(true);
    await optimizeStorage();
    await loadStorageInfo();
    Alert.alert('Optimized', 'Storage has been optimized');
    setOptimizing(false);
  };

  const loadModel = async (model: any) => {
    const success = await localLLM.loadModel(model);
    if (success) {
      setActiveModel(model.id);
      addDownloadedModel(model);
    }
  };

  const deleteModel = (model: any) => {
    Alert.alert(
      'Delete Model?',
      `Remove ${model.name} from device?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => {
          localLLM.deleteModel(model);
          removeDownloadedModel(model.id);
        }},
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <SettingsIcon size={28} color={colors.accent} strokeWidth={2} />
            <Text style={[styles.headerTitle, { color: colors.text }]}>Settings</Text>
          </View>
        </View>

        {/* Profile Section */}
        <Section title="Profile" icon={User} color={colors.cyan} expanded={expandedSections.profile} onToggle={() => toggleSection('profile')}>
          <SettingItem>
            <View style={styles.profileAvatar}>
              <Text style={styles.profileInitial}>{profile.name?.[0]?.toUpperCase() || '?'}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: SPACING.md }}>
              <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>{profile.name || 'Not set'}</Text>
              <Text style={{ color: colors.muted, fontSize: 13 }}>{profile.email || 'No email'}</Text>
            </View>
          </SettingItem>
          <Divider />
          <InputItem label="Name" value={profile.name} onChangeText={t => updateProfile({ name: t })} placeholder="Your name" icon={User} />
          <InputItem label="Email" value={profile.email} onChangeText={t => updateProfile({ email: t })} placeholder="your@email.com" keyboardType="email-address" icon={Mail} />
          <InputItem label="Phone" value={profile.phone} onChangeText={t => updateProfile({ phone: t })} placeholder="+91 98765 43210" keyboardType="phone-pad" icon={Phone} />
          <InputItem label="Address" value={profile.address} onChangeText={t => updateProfile({ address: t })} placeholder="City, Country" icon={MapPin} />
        </Section>

        {/* AI Section */}
        <Section title="AI & Model" icon={Brain} color={colors.purple} expanded={expandedSections.ai} onToggle={() => toggleSection('ai')}>
          <ToggleItem
            title="Local-First Mode"
            subtitle="Run AI entirely on-device (no API key needed)"
            value={settings.agentMode === 'local'}
            onToggle={() => updateSettings({ agentMode: settings.agentMode === 'local' ? 'cloud' : 'local' })}
            color={colors.purple}
          />
          <Divider />
          <SelectItem
            label="Mode"
            value={settings.agentMode === 'local' ? 'Local (On-Device)' : 'Cloud (API)'}
            onPress={() => updateSettings({ agentMode: settings.agentMode === 'local' ? 'cloud' : 'local' })}
            color={colors.purple}
          />
          <Divider />
          {settings.agentMode === 'cloud' && (
            <>
              <InputItem
                label="API Key (Gemini)"
                value={apiKey}
                onChangeText={handleApiKeyChange}
                placeholder="Enter your Google AI Studio API key"
                secureTextEntry={true}
                icon={Key}
              />
              <Divider />
              <SelectItem
                label="Model"
                value={MODEL_CATALOG.find(m => m.id === settings.model)?.name || settings.model}
                onPress={() => setShowModelManager(true)}
                color={colors.purple}
              />
              <Divider />
            </>
          )}
          {settings.agentMode === 'local' && (
            <>
              <SelectItem
                label="Local Model"
                value={llm.modelId ? (availableModels.find(m => m.id === llm.modelId)?.name || downloadedModels.find(m => m.id === llm.modelId)?.name || 'None loaded') : 'No model loaded'}
                onPress={() => setShowModelManager(true)}
                color={colors.purple}
              />
              <Divider />
            </>
          )}
          <InputItem
            label="System Prompt"
            value={systemPrompt}
            onChangeText={handleSystemPromptChange}
            placeholder="Custom system prompt"
            multiline
            numberOfLines={3}
            icon={FileText}
          />
          <Divider />
          <SliderItem
            label="Temperature"
            value={settings.temperature}
            min={0}
            max={1}
            step={0.1}
            onChange={v => updateSettings({ temperature: v })}
            color={colors.purple}
          />
          <SliderItem
            label="Max Tokens"
            value={settings.maxTokens}
            min={512}
            max={8192}
            step={256}
            onChange={v => updateSettings({ maxTokens: v })}
            color={colors.purple}
          />
        </Section>

        {/* Voice Section */}
        <Section title="Voice" icon={Mic} color={colors.pink} expanded={expandedSections.voice} onToggle={() => toggleSection('voice')}>
          <ToggleItem
            title="Auto-read Responses"
            subtitle="Speak assistant responses automatically"
            value={settings.voiceOn}
            onToggle={() => updateSettings({ voiceOn: !settings.voiceOn })}
            color={colors.pink}
          />
          <Divider />
          <SelectItem
            label="Language"
            value={settings.voiceLang === 'auto' ? 'Auto-detect' : settings.voiceLang === 'en-IN' ? 'English (India)' : settings.voiceLang === 'te-IN' ? 'Telugu' : 'Hindi'}
            onPress={() => updateSettings({ voiceLang: settings.voiceLang === 'auto' ? 'en-IN' : settings.voiceLang === 'en-IN' ? 'te-IN' : settings.voiceLang === 'te-IN' ? 'hi-IN' : 'auto' })}
            color={colors.pink}
          />
          <Divider />
          <SliderItem
            label="Speed"
            value={settings.voiceSpeed}
            min={0.5}
            max={2.0}
            step={0.05}
            onChange={v => updateSettings({ voiceSpeed: v })}
            color={colors.pink}
          />
          <Divider />
          <SliderItem
            label="Volume"
            value={settings.voiceVolume}
            min={0}
            max={1}
            step={0.1}
            onChange={v => updateSettings({ voiceVolume: v })}
            color={colors.pink}
          />
          <Divider />
          <ToggleItem
            title="Haptic Feedback"
            subtitle="Vibration on interactions"
            value={settings.haptics}
            onToggle={() => updateSettings({ haptics: !settings.haptics })}
            color={colors.pink}
          />
          <Divider />
          <ToggleItem
            title="Continuous Listening"
            subtitle="Keep listening after each response (Voice tab)"
            value={settings.continuousListening}
            onToggle={() => updateSettings({ continuousListening: !settings.continuousListening })}
            color={colors.pink}
          />
        </Section>

        {/* Features Section */}
        <Section title="Features" icon={Zap} color={colors.orange} expanded={expandedSections.features} onToggle={() => toggleSection('features')}>
          <ToggleItem
            title="Auto Memory"
            subtitle="Automatically save important facts from conversations"
            value={settings.memoryAuto}
            onToggle={() => updateSettings({ memoryAuto: !settings.memoryAuto })}
            color={colors.orange}
          />
          <Divider />
          <ToggleItem
            title="Knowledge Base"
            subtitle="Enable personal notes and document storage"
            value={settings.knowledgeEnabled}
            onToggle={() => updateSettings({ knowledgeEnabled: !settings.knowledgeEnabled })}
            color={colors.orange}
          />
          <Divider />
          <SelectItem
            label="Web Search"
            value={settings.webSearch === 'auto' ? 'Auto (when needed)' : settings.webSearch === 'on' ? 'Always On' : 'Off'}
            onPress={() => updateSettings({ webSearch: settings.webSearch === 'auto' ? 'on' : settings.webSearch === 'on' ? 'off' : 'auto' })}
            color={colors.orange}
          />
          <Divider />
          <ToggleItem
            title="Auto-save Chats"
            subtitle="Persist conversation history"
            value={settings.autoSaveChats}
            onToggle={() => updateSettings({ autoSaveChats: !settings.autoSaveChats })}
            color={colors.orange}
          />
          <Divider />
          <ToggleItem
            title="Compress Storage"
            subtitle="Compress stored data to save space"
            value={settings.compressStorage}
            onToggle={() => updateSettings({ compressStorage: !settings.compressStorage })}
            color={colors.orange}
          />
        </Section>

        {/* Browser Section */}
        <Section title="Browser" icon={Globe} color={colors.cyan} expanded={expandedSections.browser} onToggle={() => toggleSection('browser')}>
          <ToggleItem
            title="Block Ads"
            subtitle="Hide ads and trackers on web pages"
            value={settings.blockAds}
            onToggle={() => updateSettings({ blockAds: !settings.blockAds })}
            color={colors.cyan}
          />
          <Divider />
          <ToggleItem
            title="Block Trackers"
            subtitle="Prevent tracking scripts"
            value={settings.blockTrackers}
            onToggle={() => updateSettings({ blockTrackers: !settings.blockTrackers })}
            color={colors.cyan}
          />
          <Divider />
          <ToggleItem
            title="JavaScript Enabled"
            subtitle="Allow JavaScript execution (required for most sites)"
            value={settings.javaScriptEnabled}
            onToggle={() => updateSettings({ javaScriptEnabled: !settings.javaScriptEnabled })}
            color={colors.cyan}
          />
          <Divider />
          <InputItem
            label="User Agent"
            value={settings.browserUserAgent}
            onChangeText={t => updateSettings({ browserUserAgent: t })}
            placeholder="Custom user agent string"
            icon={Monitor}
          />
        </Section>

        {/* Privacy Section */}
        <Section title="Privacy & Security" icon={Shield} color={colors.warn} expanded={expandedSections.privacy} onToggle={() => toggleSection('privacy')}>
          <ToggleItem
            title="Local-Only Mode"
            subtitle="Hard disable all network requests (offline only)"
            value={settings.localOnlyMode}
            onToggle={() => updateSettings({ localOnlyMode: !settings.localOnlyMode })}
            color={colors.warn}
          />
          <Divider />
          <ToggleItem
            title="Analytics"
            subtitle="Anonymous usage analytics (disabled by default)"
            value={settings.analyticsEnabled}
            onToggle={() => updateSettings({ analyticsEnabled: !settings.analyticsEnabled })}
            color={colors.warn}
          />
          <Divider />
          <ToggleItem
            title="Crash Reporting"
            subtitle="Send crash reports for debugging"
            value={settings.crashReporting}
            onToggle={() => updateSettings({ crashReporting: !settings.crashReporting })}
            color={colors.warn}
          />
          <Divider />
          <ActionItem
            title="Clear Chat History"
            subtitle={`${messages.length} messages`}
            onPress={() => {
              Alert.alert('Clear Chat History?', 'This cannot be undone.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Clear', style: 'destructive', onPress: clearMessages },
              ]);
            }}
            color={colors.warn}
            icon={Trash2}
          />
          <Divider />
          <ActionItem
            title="Clear Memories"
            subtitle={`${memories.length} memories`}
            onPress={() => {
              Alert.alert('Clear Memories?', 'This cannot be undone.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Clear', style: 'destructive', onPress: clearMemories },
              ]);
            }}
            color={colors.warn}
            icon={Brain}
          />
          <Divider />
          <ActionItem
            title="Clear Knowledge Base"
            subtitle={`${knowledge.length} notes`}
            onPress={() => {
              Alert.alert('Clear Knowledge Base?', 'This cannot be undone.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Clear', style: 'destructive', onPress: clearKnowledge },
              ]);
            }}
            color={colors.warn}
            icon={BookOpen}
          />
          <Divider />
          <ActionItem
            title="Clear Reminders"
            subtitle={`${reminders.length} reminders`}
            onPress={() => {
              Alert.alert('Clear Reminders?', 'This cannot be undone.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Clear', style: 'destructive', onPress: clearReminders },
              ]);
            }}
            color={colors.warn}
            icon={Bell}
          />
          <Divider />
          <ActionItem
            title="Clear Workflows"
            subtitle={`${tasks.length} workflows`}
            onPress={() => {
              Alert.alert('Clear Workflows?', 'This cannot be undone.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Clear', style: 'destructive', onPress: clearTasks },
              ]);
            }}
            color={colors.warn}
            icon={Target}
          />
        </Section>

        {/* Data Section */}
        <Section title="Data Management" icon={Database} color={colors.good} expanded={expandedSections.data} onToggle={() => toggleSection('data')}>
          {storageInfo && (
            <View style={styles.storageInfo}>
              <Text style={{ color: colors.text, fontSize: 13, marginBottom: SPACING.xs }}>AsyncStorage: {(storageInfo.asyncStorageSize / 1024).toFixed(1)} KB</Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>Files: {(storageInfo.fileSystemSize / 1024 / 1024).toFixed(2)} MB</Text>
            </View>
          )}
          <Divider />
          <ActionItem
            title="Export All Data"
            subtitle="Backup messages, memories, notes, settings"
            onPress={handleExport}
            loading={exporting}
            color={colors.good}
            icon={Download}
          />
          <Divider />
          <ActionItem
            title="Import Data"
            subtitle="Restore from a backup file"
            onPress={handleImport}
            loading={importing}
            color={colors.good}
            icon={Upload}
          />
          <Divider />
          <ActionItem
            title="Optimize Storage"
            subtitle="Compress and clean up old data"
            onPress={handleOptimize}
            loading={optimizing}
            color={colors.good}
            icon={RefreshCw}
          />
          <Divider />
          <ActionItem
            title="Clear ALL Data"
            subtitle="Nuclear option - everything gone forever"
            onPress={handleClearAll}
            color={colors.danger}
            icon={Trash2}
            destructive
          />
        </Section>

        {/* Model Manager Modal */}
        <Modal visible={showModelManager} animationType="slide" transparent onRequestClose={() => setShowModelManager(false)}>
          <View style={styles.modalBackdrop}>
            <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border, maxHeight: 500 }]}>
              <View style={styles.sheetHeader}>
                <Text style={[styles.sheetTitle, { color: colors.text }]}>Model Manager</Text>
                <Pressable onPress={() => setShowModelManager(false)}>
                  <X size={24} color={colors.text} strokeWidth={2} />
                </Pressable>
              </View>
              <ScrollView style={styles.modelList} showsVerticalScrollIndicator={false}>
                {settings.agentMode === 'local' ? (
                  <>
                    <Text style={{ color: colors.muted, fontSize: 13, marginBottom: SPACING.sm, paddingHorizontal: SPACING.md }}>Downloaded Models</Text>
                    {downloadedModels.length === 0 ? (
                      <Text style={{ color: colors.muted, padding: SPACING.md, textAlign: 'center' }}>No models downloaded yet</Text>
                    ) : (
                      downloadedModels.map(model => (
                        <Pressable key={model.id} style={[styles.modelItem, llm.modelId === model.id && styles.modelItemActive]}>
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <Text style={[styles.modelName, { color: colors.text }]}>{model.name}</Text>
                              {llm.modelId === model.id && <Text style={{ color: colors.good, fontSize: 11, fontWeight: '700', backgroundColor: colors.good + '20', paddingHorizontal: 6, paddingVertical: 2, borderRadius: RADIUS.full }}>Loaded</Text>}
                            </View>
                            <Text style={[styles.modelMeta, { color: colors.muted }]}>{model.size} • {model.parameters} • {model.contextLength.toLocaleString()} ctx • {model.architecture}</Text>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            {llm.modelId !== model.id && (
                              <Pressable onPress={() => loadModel(model)} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.md, backgroundColor: colors.accent }}>
                                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '600' }}>Load</Text>
                              </Pressable>
                            )}
                            <Pressable onPress={() => deleteModel(model)} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.md, backgroundColor: colors.danger + '20', borderWidth: 1, borderColor: colors.danger }}>
                              <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '600' }}>Delete</Text>
                            </Pressable>
                          </View>
                        </Pressable>
                      ))
                    )}

                    <Text style={{ color: colors.muted, fontSize: 13, marginTop: SPACING.lg, marginBottom: SPACING.sm, paddingHorizontal: SPACING.md }}>Recommended Models (Tap to Download)</Text>
                    {availableModels.filter(m => m.recommended && !downloadedModels.find(d => d.id === m.id)).map(model => (
                      <Pressable key={model.id} onPress={() => loadModel(model)} style={styles.modelItem}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.modelName, { color: colors.text }]}>{model.name}</Text>
                          <Text style={[styles.modelMeta, { color: colors.muted }]}>{model.size} • {model.parameters} • {model.tags.slice(0, 3).join(', ')}</Text>
                        </View>
                        <DownloadCloud size={20} color={colors.accent} strokeWidth={2} />
                      </Pressable>
                    ))}
                  </>
                ) : (
                  <>
                    <Text style={{ color: colors.muted, fontSize: 13, marginBottom: SPACING.sm, paddingHorizontal: SPACING.md }}>Cloud Models (Gemini)</Text>
                    {[
                      { id: 'gemini-1.5-flash-latest', name: 'Gemini 1.5 Flash', desc: 'Fast, efficient, great for chat' },
                      { id: 'gemini-1.5-pro-latest', name: 'Gemini 1.5 Pro', desc: 'Most capable, complex reasoning' },
                      { id: 'gemini-1.5-flash-8b-latest', name: 'Gemini 1.5 Flash 8B', desc: 'Ultra-fast, smaller model' },
                      { id: 'gemini-flash-lite-latest', name: 'Gemini Flash Lite', desc: 'Lowest latency, basic tasks' },
                    ].map(model => (
                      <Pressable key={model.id} onPress={() => { updateSettings({ model: model.id }); setShowModelManager(false); }} style={[styles.modelItem, settings.model === model.id && styles.modelItemActive]}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.modelName, { color: colors.text }]}>{model.name}</Text>
                          <Text style={[styles.modelMeta, { color: colors.muted }]}>{model.desc}</Text>
                        </View>
                        {settings.model === model.id && <CheckCircle size={20} color={colors.accent} strokeWidth={2} />}
                      </Pressable>
                    ))}
                  </>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Export/Import Modal */}
        <Modal visible={showExportImport} animationType="slide" transparent onRequestClose={() => setShowExportImport(false)}>
          <View style={styles.modalBackdrop}>
            <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>Export / Import Data</Text>
              <ActionItem
                title="Export All Data"
                subtitle="Backup messages, memories, notes, settings"
                onPress={handleExport}
                loading={exporting}
                color={colors.good}
                icon={Download}
              />
              <Divider />
              <ActionItem
                title="Import Data"
                subtitle="Restore from a backup file"
                onPress={handleImport}
                loading={importing}
                color={colors.good}
                icon={Upload}
              />
              <Divider />
              <ActionItem
                title="Optimize Storage"
                subtitle="Compress and clean up old data"
                onPress={handleOptimize}
                loading={optimizing}
                color={colors.good}
                icon={RefreshCw}
              />
              <Divider />
              <ActionItem
                title="Clear ALL Data"
                subtitle="Nuclear option - everything gone forever"
                onPress={handleClearAll}
                color={colors.danger}
                icon={Trash2}
                destructive
              />
            </View>
          </View>
        </Modal>

        {/* About Section */}
        <Section title="About" icon={Info} color={colors.accent} expanded={expandedSections.about} onToggle={() => toggleSection('about')}>
          <View style={styles.aboutCard}>
            <View style={styles.aboutIcon}>
              <Zap size={32} color={colors.accent} strokeWidth={2} />
            </View>
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800', marginTop: SPACING.md, textAlign: 'center' }}>Pulse OS</Text>
            <Text style={{ color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: 4 }}>Version 1.0.0</Text>
            <Text style={{ color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: 8, lineHeight: 20, paddingHorizontal: SPACING.lg }}>
              A privacy-first, local AI assistant for Android.
              Runs entirely on-device with optional cloud fallback.
              No accounts, no tracking, your data stays yours.
            </Text>
            <View style={styles.aboutLinks}>
              <Pressable style={styles.aboutLink}>
                <Github size={18} color={colors.accent} strokeWidth={2} />
                <Text style={{ color: colors.accent, marginLeft: 6, fontWeight: '600' }}>GitHub</Text>
              </Pressable>
              <Pressable style={styles.aboutLink}>
                <Mail size={18} color={colors.accent} strokeWidth={2} />
                <Text style={{ color: colors.accent, marginLeft: 6, fontWeight: '600' }}>Contact</Text>
              </Pressable>
              <Pressable style={styles.aboutLink}>
                <Heart size={18} color={colors.danger} strokeWidth={2} />
                <Text style={{ color: colors.accent, marginLeft: 6, fontWeight: '600' }}>Made with ❤️</Text>
              </Pressable>
            </View>
            <View style={{ marginTop: SPACING.lg, paddingTop: SPACING.lg, borderTopWidth: 1, borderTopColor: colors.border }}>
              <Text style={{ color: colors.muted, fontSize: 11, textAlign: 'center' }}>Built with Expo, React Native, Zustand, llama.rn, and ❤️</Text>
              <Text style={{ color: colors.muted, fontSize: 11, textAlign: 'center', marginTop: 4 }}>Models from Hugging Face (Gemma, Qwen, Phi, Llama, SmolLM, Nemotron)</Text>
            </View>
          </View>
        </Section>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ============================================================================
// SETTING COMPONENTS
// ============================================================================

interface SectionProps {
  title: string;
  icon: any;
  color: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

function Section({ title, icon: Icon, color, expanded, onToggle, children }: SectionProps) {
  const colors = useColors();
  return (
    <View style={[styles.section, { borderColor: color }]}>
      <Pressable onPress={onToggle} style={styles.sectionHeader}>
        <View style={styles.sectionIconWrapper}>
          <Icon size={20} color={color} strokeWidth={2} />
        </View>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
        {expanded ? <ChevronUp size={20} color={colors.muted} strokeWidth={2} /> : <ChevronDown size={20} color={colors.muted} strokeWidth={2} />}
      </Pressable>
      {expanded && <View style={styles.sectionContent}>{children}</View>}
    </View>
  );
}

function Divider() {
  const colors = useColors();
  return <View style={[styles.divider, { backgroundColor: colors.border }]} />;
}

interface SettingItemProps {
  children: React.ReactNode;
}

function SettingItem({ children }: SettingItemProps) {
  return <View style={styles.settingItem}>{children}</View>;
}

interface ToggleItemProps {
  title: string;
  subtitle: string;
  value: boolean;
  onToggle: () => void;
  color: string;
}

function ToggleItem({ title, subtitle, value, onToggle, color }: ToggleItemProps) {
  const colors = useColors();
  return (
    <SettingItem>
      <Pressable onPress={onToggle} style={styles.toggleRow}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: '500' }}>{title}</Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{subtitle}</Text>
        </View>
        <View style={{
          width: 48, height: 28, borderRadius: 14,
          backgroundColor: value ? color : colors.surface3,
          borderWidth: 1, borderColor: value ? color : colors.border,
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
    </SettingItem>
  );
}

interface SelectItemProps {
  label: string;
  value: string;
  onPress: () => void;
  color: string;
}

function SelectItem({ label, value, onPress, color }: SelectItemProps) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} style={styles.selectRow}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 }}>{label}</Text>
        <Text style={{ color: colors.text, fontSize: 15 }}>{value}</Text>
      </View>
      <ChevronRight size={20} color={colors.muted} strokeWidth={2} />
    </Pressable>
  );
}

interface InputItemProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  secureTextEntry?: boolean;
  multiline?: boolean;
  numberOfLines?: number;
  keyboardType?: 'default' | 'email-address' | 'phone-pad' | 'numeric';
  icon: any;
}

function InputItem({ label, value, onChangeText, placeholder, secureTextEntry, multiline, numberOfLines, keyboardType, icon: Icon }: InputItemProps) {
  const colors = useColors();
  return (
    <SettingItem>
      <View style={styles.inputRow}>
        <Icon size={20} color={colors.muted} strokeWidth={2} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          secureTextEntry={secureTextEntry}
          multiline={multiline}
          numberOfLines={numberOfLines}
          keyboardType={keyboardType}
          style={[styles.textInput, { color: colors.text, flex: 1 }]}
          placeholderTextColor={colors.muted}
        />
      </View>
    </SettingItem>
  );
}

interface SliderItemProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  color: string;
}

function SliderItem({ label, value, min, max, step, onChange, color }: SliderItemProps) {
  const colors = useColors();
  return (
    <SettingItem>
      <View style={styles.sliderRow}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>{label}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{min}</Text>
            <View style={{ flex: 1, height: 4, backgroundColor: colors.surface3, borderRadius: 2 }}>
              <View style={{ width: `${(value - min) / (max - min) * 100}%`, height: 4, backgroundColor: color, borderRadius: 2 }} />
            </View>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{max}</Text>
          </View>
        </View>
        <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600', minWidth: 50, textAlign: 'right' }}>{value.toFixed(step < 1 ? 2 : 0)}</Text>
      </View>
    </SettingItem>
  );
}

interface ActionItemProps {
  title: string;
  subtitle: string;
  onPress: () => void;
  color: string;
  icon: any;
  loading?: boolean;
  destructive?: boolean;
}

function ActionItem({ title, subtitle, onPress, color, icon: Icon, loading, destructive }: ActionItemProps) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} disabled={loading} style={[styles.actionRow, destructive && { backgroundColor: colors.danger + '15' }]}>
      <View style={[
        styles.actionIconWrapper,
        { backgroundColor: color + '20' }
      ]}>
        <Icon size={20} color={destructive ? colors.danger : color} strokeWidth={2} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: destructive ? colors.danger : colors.text, fontSize: 15, fontWeight: '500' }}>{title}</Text>
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{subtitle}</Text>
      </View>
      {loading ? <ActivityIndicator size="small" color={color} /> : <ChevronRight size={20} color={colors.muted} strokeWidth={2} />}
    </Pressable>
  );
}

// Need these icons
import { Phone, MapPin, FileText, BookOpen, Target, DownloadCloud, CheckCircle, ActivityIndicator, X, ChevronRight, ChevronUp, ChevronDown, Zap, Globe, Shield, Database, Download, Upload, RefreshCw, Trash2, Info, Heart, Github, Mail, Settings as SettingsIcon, User, Bell, Mic, Moon, Sun, Monitor, Palette, Language, Key, Wifi, WifiOff, HardDrive, Sparkles, Minimize, Maximize, RotateCw, Home, ArrowUpRight, Volume2, VolumeX, Eye, EyeOff, Pin, PinOff, Plus, Search } from 'lucide-react-native';

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: SPACING.md, paddingTop: SPACING.md, gap: SPACING.lg, paddingBottom: 40 },
  header: { paddingVertical: SPACING.md },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  headerTitle: { fontSize: 24, fontWeight: '800' },
  section: { backgroundColor: '#111622', borderRadius: RADIUS.xl, borderWidth: 2, overflow: 'hidden' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: SPACING.md },
  sectionIconWrapper: { width: 36, height: 36, borderRadius: RADIUS.md, backgroundColor: color => color + '20', alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 17, fontWeight: '700', flex: 1, marginLeft: SPACING.md },
  sectionContent: { paddingHorizontal: SPACING.md, paddingBottom: SPACING.md, gap: 0 },
  settingItem: { paddingVertical: SPACING.sm, borderBottomWidth: 1, borderBottomColor: '#1F293B' },
  divider: { height: 1, marginHorizontal: SPACING.md },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: SPACING.sm },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  textInput: { fontSize: 15, paddingVertical: SPACING.xs },
  sliderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.md },
  actionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: SPACING.sm, borderBottomWidth: 1, borderBottomColor: '#1F293B' },
  actionIconWrapper: { width: 36, height: 36, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  storageInfo: { flexDirection: 'row', gap: SPACING.lg, paddingVertical: SPACING.sm },
  modelList: { paddingHorizontal: SPACING.xs },
  modelItem: { flexDirection: 'row', alignItems: 'center', padding: SPACING.md, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: '#1F293B', backgroundColor: '#182032', marginHorizontal: SPACING.xs, marginVertical: SPACING.xs },
  modelItemActive: { borderColor: '#6366F1', backgroundColor: 'rgba(99,102,241,0.16)' },
  modelName: { fontSize: 14, fontWeight: '600' },
  modelMeta: { fontSize: 11, marginTop: 2 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#111622', borderTopLeftRadius: RADIUS.xxl, borderTopRightRadius: RADIUS.xxl, padding: SPACING.lg, gap: SPACING.md, borderTopWidth: 1 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  sheetTitle: { fontSize: 18, fontWeight: '700' },
  aboutCard: { alignItems: 'center', paddingVertical: SPACING.xl },
  aboutIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#6366F120', alignItems: 'center', justifyContent: 'center' },
  aboutLinks: { flexDirection: 'row', gap: SPACING.xl, marginTop: SPACING.lg },
  aboutLink: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderRadius: RADIUS.md, backgroundColor: '#182032', borderWidth: 1, borderColor: '#1F293B' },
  profileAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#6366F1', alignItems: 'center', justifyContent: 'center' },
  profileInitial: { fontSize: 18, fontWeight: '700', color: '#fff' },
  profileInput: { borderWidth: 1, borderColor: '#1F293B', borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, fontSize: 15, color: '#fff', backgroundColor: '#182032', marginTop: SPACING.xs },
});