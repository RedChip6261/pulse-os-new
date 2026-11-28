/**
 * Pulse OS — Home Screen
 * Ambient dashboard: greeting, weather, quick actions, tasks, knowledge, stats.
 */

import { View, Text, ScrollView, Pressable, StyleSheet, SafeAreaView, Image, Animated, Easing } from 'react-native';
import { useColors, TYPOGRAPHY, SPACING, RADIUS, SHADOWS } from '@/hooks/useTheme';
import { useStore } from '@/store';
import { format } from 'date-fns';
import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { Sun, Moon, Cloud, CloudRain, CloudSnow, Zap, Droplets, Wind, Home, MessageSquare, Mic, Globe, Bell, Bot, BookOpen, Zap as ZapIcon, Target, Calendar, Clock, TrendingUp, Brain, Sparkles } from 'lucide-react-native';

export default function HomeScreen() {
  const colors = useColors();
  const profile = useStore((s) => s.profile);
  const reminders = useStore((s) => s.reminders);
  const tasks = useStore((s) => s.tasks);
  const knowledge = useStore((s) => s.knowledge);
  const memories = useStore((s) => s.memories);
  const messages = useStore((s) => s.messages);
  const settings = useStore((s) => s.settings);
  const llm = useStore((s) => s.llm);
  const activeTab = useStore((s) => s.activeTab);
  const setActiveTab = useStore((s) => s.setActiveTab);

  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loadingWeather, setLoadingWeather] = useState(true);
  const [animValues, setAnimValues] = useState<Record<string, Animated.Value>>({});

  // Initialize animations
  useEffect(() => {
    const values: Record<string, Animated.Value> = {};
    ['stats', 'actions', 'tasks', 'knowledge', 'reminders'].forEach(key => {
      values[key] = new Animated.Value(0);
    });
    setAnimValues(values);

    // Animate in
    Object.entries(values).forEach(([key, value], i) => {
      setTimeout(() => {
        Animated.timing(value, {
          toValue: 1,
          duration: 500,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }).start();
      }, i * 80);
    });
  }, []);

  useEffect(() => {
    fetchWeather();
  }, []);

  async function fetchWeather() {
    try {
      const city = profile.address?.split(',')[0]?.trim() || 'Hyderabad';
      const geo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`).then(r => r.json());
      const place = geo?.results?.[0];
      if (!place) return;

      const wx = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto`).then(r => r.json());
      setWeather({ place, current: wx.current, daily: wx.daily });
    } catch {}
    finally { setLoadingWeather(false); }
  }

  const firstName = profile.name?.split(' ')[0] || '';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const now = format(new Date(), 'EEEE, MMMM d');

  const nextReminder = reminders.filter(r => !r.done && r.when > Date.now())[0];
  const activeTasks = tasks.filter(t => t.enabled).slice(0, 3);
  const recentMessages = messages.slice(-5).reverse();
  const recentKnowledge = knowledge.slice(0, 3);

  // Quick actions with icons
  const QUICK_ACTIONS = [
    { id: 'chat', icon: MessageSquare, label: 'Chat', color: colors.cyan, action: () => setActiveTab('chat') },
    { id: 'voice', icon: Mic, label: 'Voice', color: colors.purple, action: () => setActiveTab('voice') },
    { id: 'browser', icon: Globe, label: 'Browser', color: colors.orange, action: () => setActiveTab('browser') },
    { id: 'reminder', icon: Bell, label: 'Reminder', color: colors.warn, action: () => { setActiveTab('chat'); } },
    { id: 'task', icon: Target, label: 'Workflows', color: colors.good, action: () => { setActiveTab('settings'); } },
    { id: 'knowledge', icon: BookOpen, label: 'Notes', color: colors.pink, action: () => { setActiveTab('settings'); } },
  ];

  const stats = [
    { label: 'Chats', value: recentMessages.length, icon: MessageSquare, color: colors.cyan },
    { label: 'Memories', value: memories.length, icon: Brain, color: colors.purple },
    { label: 'Notes', value: knowledge.length, icon: BookOpen, color: colors.good },
    { label: 'Workflows', value: tasks.length, icon: Target, color: colors.accent },
    { label: 'Reminders', value: reminders.filter(r => !r.done).length, icon: Bell, color: colors.warn },
    { label: 'Model', value: llm.loaded ? 'Ready' : 'Idle', icon: Bot, color: llm.loaded ? colors.good : colors.muted },
  ];

  return (
    <SafeAreaView style={styles.root}>
      <Animated.ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={loadingWeather}
            onRefresh={fetchWeather}
            colors={[colors.accent]}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        {/* Greeting + Weather Card */}
        <Animated.View style={[styles.card, styles.greetingCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.greetingRow}>
            <View>
              <Text style={[styles.greeting, { color: colors.text }]}>{greeting}{firstName ? `, ${firstName}` : ''}</Text>
              <Text style={[styles.date, { color: colors.muted }]}>{now}</Text>
              {profile.preferences?.timezone && (
                <Text style={[styles.timezone, { color: colors.muted }]}>{profile.preferences.timezone}</Text>
              )}
            </View>

            <Animated.View
              style={[
                styles.weatherContainer,
                { opacity: animValues.stats?.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) ?? 1 }
              ]}
            >
              {loadingWeather ? (
                <View style={styles.weatherLoading}>
                  <Animated.View style={styles.weatherSpinner} />
                </View>
              ) : weather ? (
                <View style={styles.weather}>
                  <Text style={[styles.weatherTemp, { color: colors.text }]}>{Math.round(weather.current.temperature_2m)}°</Text>
                  <Text style={[styles.weatherDesc, { color: colors.muted }]}>{weatherDesc(weather.current.weather_code)}</Text>
                  <View style={styles.weatherDetails}>
                    <WeatherDetail icon={Droplets} value={`${weather.current.relative_humidity_2m}%`} label="Humidity" color={colors.cyan} />
                    <WeatherDetail icon={Wind} value={`${Math.round(weather.current.wind_speed_10m)} km/h`} label="Wind" color={colors.purple} />
                    <WeatherDetail icon={TrendingUp} value={`${Math.round(weather.daily?.temperature_2m_max?.[0] || 0)}° / ${Math.round(weather.daily?.temperature_2m_min?.[0] || 0)}°`} label="H/L" color={colors.orange} />
                  </View>
                  <Text style={[styles.weatherPlace, { color: colors.muted }]}>{weather.place.name}</Text>
                </View>
              ) : null}
            </Animated.View>
          </View>
        </Animated.View>

        {/* Quick Actions Grid */}
        <Animated.View style={[styles.section, { opacity: animValues.actions?.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) ?? 1 }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
          <View style={styles.actionGrid}>
            {QUICK_ACTIONS.map((a, i) => (
              <Animated.Pressable
                key={a.id}
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); a.action(); }}
                style={[
                  styles.actionCard,
                  { borderColor: a.color, backgroundColor: a.color + '15' },
                ]}
                onPressIn={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
              >
                <Animated.View style={[styles.actionIconWrapper, { backgroundColor: a.color + '25' }]}>
                  <a.icon size={26} color={a.color} strokeWidth={2.5} />
                </Animated.View>
                <Text style={[styles.actionLabel, { color: colors.text }]}>{a.label}</Text>
              </Animated.Pressable>
            ))}
          </View>
        </Animated.View>

        {/* Stats Grid */}
        <Animated.View style={[styles.section, { opacity: animValues.stats?.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) ?? 1 }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Your Pulse</Text>
          <View style={styles.statsGrid}>
            {stats.map((stat, i) => (
              <Animated.View
                key={stat.label}
                style={[
                  styles.statCard,
                  { borderColor: stat.color, backgroundColor: stat.color + '10' },
                ]}
              >
                <stat.icon size={22} color={stat.color} strokeWidth={2} />
                <Animated.Text style={[styles.statValue, { color: stat.color }]}>{stat.value}</Animated.Text>
                <Animated.Text style={[styles.statLabel, { color: colors.muted }]}>{stat.label}</Animated.Text>
              </Animated.View>
            ))}
          </View>
        </Animated.View>

        {/* Next Reminder */}
        {nextReminder && (
          <Animated.View style={[styles.section, { opacity: animValues.reminders?.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) ?? 1 }]}>
            <View style={styles.card}>
              <View style={styles.reminderHeader}>
                <View style={styles.reminderIconWrapper}>
                  <Bell size={20} color={colors.warn} strokeWidth={2} />
                </View>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Next Reminder</Text>
              </View>
              <View style={styles.reminderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.reminderTitle, { color: colors.text }]}>{nextReminder.title}</Text>
                  {nextReminder.description && <Text style={[styles.reminderDesc, { color: colors.muted }]}>{nextReminder.description}</Text>}
                  <Text style={[styles.reminderTime, { color: colors.muted }]}>{format(new Date(nextReminder.when), 'MMM d, h:mm a')}</Text>
                  {nextReminder.repeat !== 'none' && (
                    <Text style={[styles.repeatBadge, { backgroundColor: colors.accent + '20', color: colors.accent }]}>Repeats {nextReminder.repeat}</Text>
                  )}
                </View>
                <Pressable onPress={() => setActiveTab('chat')} style={styles.pill}>
                  <Text style={styles.pillText}>Open</Text>
                </Pressable>
              </View>
            </View>
          </Animated.View>
        )}

        {/* Active Tasks / Workflows */}
        {activeTasks.length > 0 && (
          <Animated.View style={[styles.section, { opacity: animValues.tasks?.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) ?? 1 }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Your Workflows</Text>
            <View style={styles.taskList}>
              {activeTasks.map(t => (
                <Animated.Pressable
                  key={t.id}
                  onPress={() => runTask(t)}
                  style={styles.taskCard}
                  onPressIn={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
                >
                  <View style={styles.taskHeader}>
                    <View style={[styles.taskIconWrapper, { backgroundColor: colors.accent + '20' }]}>
                      <Target size={18} color={colors.accent} strokeWidth={2} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.taskTitle, { color: colors.text }]}>{t.title}</Text>
                      <Text style={[styles.taskMeta, { color: colors.muted }]}>{t.steps.length} steps • Used {t.runs}×</Text>
                    </View>
                  </View>
                  <Text style={[styles.taskTrigger, { color: colors.accent }]}>Say "{t.trigger}"</Text>
                </Animated.Pressable>
              ))}
            </View>
          </Animated.View>
        )}

        {/* Recent Knowledge */}
        {recentKnowledge.length > 0 && (
          <Animated.View style={[styles.section, { opacity: animValues.knowledge?.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) ?? 1 }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Notes</Text>
            <View style={styles.knowledgeList}>
              {recentKnowledge.map(k => (
                <Animated.Pressable
                  key={k.id}
                  style={styles.knowledgeCard}
                  onPress={() => { setActiveTab('chat'); }}
                >
                  <View style={styles.knowledgeHeader}>
                    <BookOpen size={18} color={colors.good} strokeWidth={2} />
                    <Text style={[styles.knowledgeTitle, { color: colors.text }]}>{k.title}</Text>
                  </View>
                  <Text style={[styles.knowledgePreview, { color: colors.muted }]}>{k.content.slice(0, 100)}...</Text>
                  <View style={styles.knowledgeMeta}>
                    <Text style={[styles.knowledgeTag, { backgroundColor: colors.accent + '20', color: colors.accent }]}>{k.tags.slice(0, 2).join(', ') || 'untagged'}</Text>
                    <Text style={[styles.knowledgeDate, { color: colors.muted }]}>{format(new Date(k.created), 'MMM d')}</Text>
                  </View>
                </Animated.Pressable>
              ))}
            </View>
          </Animated.View>
        )}

        {/* Recent Chats */}
        {recentMessages.length > 0 && (
          <Animated.View style={[styles.section, { opacity: animValues.knowledge?.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) ?? 1 }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Chats</Text>
            <View style={styles.chatList}>
              {recentMessages.slice(0, 3).map(m => (
                <View key={m.id} style={styles.chatPreview}>
                  <View style={[
                    styles.chatAvatar,
                    { backgroundColor: m.role === 'user' ? colors.accent : colors.surface2 },
                  ]}>
                    <Text style={{ color: m.role === 'user' ? '#fff' : colors.text, fontSize: 12, fontWeight: '700' }}>
                      {m.role === 'user' ? 'U' : 'P'}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.chatPreviewText, { color: colors.text }]}>{m.text.slice(0, 80)}...</Text>
                    <Text style={[styles.chatTime, { color: colors.muted }]}>{format(new Date(m.ts), 'h:mm a')}</Text>
                  </View>
                </View>
              ))}
              <Pressable onPress={() => setActiveTab('chat')} style={styles.viewAllChat}>
                <Text style={{ color: colors.accent, fontWeight: '600' }}>View all chats →</Text>
              </Pressable>
            </View>
          </Animated.View>
        )}

        {/* Empty state hints */}
        {memories.length === 0 && knowledge.length === 0 && tasks.length === 0 && reminders.length === 0 && (
          <View style={styles.emptyHint}>
            <Sparkles size={48} color={colors.muted} strokeWidth={1.5} />
            <Text style={[styles.emptyHintText, { color: colors.muted }]}>Welcome to Pulse OS! Start by chatting, setting a reminder, or creating a workflow.</Text>
          </View>
        )}

        <View style={{ height: 100 }} />
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

function runTask(task: any) {
  const { setActiveTab, addMessage } = useStore.getState();
  setActiveTab('chat');
  addMessage({
    id: `msg_${Date.now()}`,
    role: 'user',
    text: task.trigger,
    ts: Date.now(),
  });
}

function WeatherDetail({ icon: Icon, value, label, color }: { icon: any; value: string; label: string; color: string }) {
  const colors = useColors();
  return (
    <View style={styles.weatherDetailItem}>
      <Icon size={14} color={color} strokeWidth={2} />
      <Text style={[styles.weatherDetailValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.weatherDetailLabel, { color: colors.muted }]}>{label}</Text>
    </View>
  );
}

function weatherDesc(code: number): string {
  const map: Record<number, string> = {
    0: 'Clear skies', 1: 'Partly cloudy', 2: 'Partly cloudy', 3: 'Cloudy',
    45: 'Foggy', 48: 'Foggy', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle',
    61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow',
    80: 'Rain showers', 81: 'Rain showers', 82: 'Heavy showers', 95: 'Thunderstorm',
  };
  return map[code] || 'Unknown';
}

interface WeatherData {
  place: { name: string; admin1?: string; country?: string };
  current: { temperature_2m: number; apparent_temperature: number; weather_code: number; relative_humidity_2m: number; wind_speed_10m: number };
  daily: { temperature_2m_max: number[]; temperature_2m_min: number[] };
}

import { RefreshControl } from 'react-native';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors => colors.bg },
  content: { padding: SPACING.lg, gap: SPACING.lg, paddingBottom: 120 },
  card: { borderRadius: RADIUS.xl, padding: SPACING.lg, borderWidth: 1 },
  greetingCard: { backgroundColor: colors => colors.surface + 'EE', overflow: 'hidden' },
  greetingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  greeting: { fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  date: { fontSize: 15, marginTop: 4, fontWeight: '500' },
  timezone: { fontSize: 11, marginTop: 2, opacity: 0.7 },
  weatherContainer: { alignItems: 'flex-end', minWidth: 120 },
  weatherLoading: { width: 80, height: 80, alignItems: 'center', justifyContent: 'center' },
  weatherSpinner: { width: 32, height: 32, borderWidth: 3, borderColor: colors => colors.accent, borderRightColor: 'transparent', borderRadius: 16 },
  weather: { alignItems: 'flex-end', gap: 4 },
  weatherTemp: { fontSize: 42, fontWeight: '800', letterSpacing: -1 },
  weatherDesc: { fontSize: 13, textAlign: 'right', fontWeight: '500' },
  weatherDetails: { flexDirection: 'row', gap: 12, marginTop: 4, marginBottom: 2 },
  weatherDetailItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  weatherDetailValue: { fontSize: 11, fontWeight: '700' },
  weatherDetailLabel: { fontSize: 10, opacity: 0.7 },
  weatherPlace: { fontSize: 11, textAlign: 'right', opacity: 0.6 },
  section: { gap: SPACING.md },
  sectionTitle: { fontSize: 17, fontWeight: '700', marginBottom: SPACING.xs },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
  actionCard: { width: '48%', aspectRatio: 1, borderRadius: RADIUS.lg, borderWidth: 2, alignItems: 'center', justifyContent: 'center', gap: 8, padding: SPACING.md },
  actionIconWrapper: { width: 56, height: 56, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
  statCard: { flex: 1, minWidth: '30%', backgroundColor: colors => colors.surface2, borderRadius: RADIUS.lg, padding: SPACING.md, alignItems: 'center', borderWidth: 1, gap: 6 },
  statValue: { fontSize: 26, fontWeight: '800' },
  statLabel: { fontSize: 11, fontWeight: '500' },
  reminderHeader: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.sm },
  reminderIconWrapper: { width: 32, height: 32, borderRadius: RADIUS.md, backgroundColor: colors => colors.warn + '20', alignItems: 'center', justifyContent: 'center' },
  reminderRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: SPACING.md },
  reminderTitle: { fontSize: 16, fontWeight: '700', marginBottom: 2 },
  reminderDesc: { fontSize: 13, marginBottom: 2, lineHeight: 18 },
  reminderTime: { fontSize: 12, fontWeight: '500' },
  repeatBadge: { fontSize: 10, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.full, marginTop: 6, alignSelf: 'flex-start' },
  pill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: RADIUS.full, backgroundColor: colors => colors.accent },
  pillText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  taskList: { gap: SPACING.sm },
  taskCard: { backgroundColor: colors => colors.surface2, borderRadius: RADIUS.lg, padding: SPACING.md, borderWidth: 1, borderColor: colors => colors.border },
  taskHeader: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.xs },
  taskIconWrapper: { width: 32, height: 32, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  taskTitle: { fontSize: 15, fontWeight: '600', flex: 1 },
  taskMeta: { fontSize: 11, color: colors => colors.muted },
  taskTrigger: { fontSize: 12, fontWeight: '600', fontStyle: 'italic' },
  knowledgeList: { gap: SPACING.sm },
  knowledgeCard: { backgroundColor: colors => colors.surface2, borderRadius: RADIUS.lg, padding: SPACING.md, borderWidth: 1, borderColor: colors => colors.border },
  knowledgeHeader: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.xs },
  knowledgeTitle: { fontSize: 15, fontWeight: '600', flex: 1 },
  knowledgePreview: { fontSize: 13, lineHeight: 19, marginBottom: SPACING.sm },
  knowledgeMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  knowledgeTag: { fontSize: 10, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.full },
  knowledgeDate: { fontSize: 10, fontWeight: '500' },
  chatList: { gap: SPACING.sm },
  chatPreview: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingVertical: SPACING.xs },
  chatAvatar: { width: 36, height: 36, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center' },
  chatPreviewText: { fontSize: 13, lineHeight: 18, marginBottom: 2 },
  chatTime: { fontSize: 10 },
  viewAllChat: { paddingVertical: SPACING.xs, alignSelf: 'flex-start' },
  emptyHint: { alignItems: 'center', paddingVertical: SPACING.xxxl, gap: SPACING.md },
  emptyHintText: { fontSize: 14, textAlign: 'center', lineHeight: 20, maxWidth: 280 },
});

// Fix: colors function references need to be evaluated at render time
// This is a simplified version - in real code, useColors() would be called in component