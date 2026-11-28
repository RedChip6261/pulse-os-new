/**
 * Pulse OS — Tab Layout
 * Bottom tab navigation with 5 tabs: Home, Chat, Voice, Browser, Settings.
 */

import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useColors, TYPOGRAPHY } from '@/hooks';
import { Home, MessageSquare, Mic, Globe, Settings, LayoutDashboard } from 'lucide-react-native';
import { useStore } from '@/store';
import { View, Text, Pressable } from 'react-native';

const Tab = createBottomTabNavigator();

export default function TabLayout() {
  const colors = useColors();
  const activeTab = useStore((s) => s.activeTab);
  const setActiveTab = useStore((s) => s.setActiveTab);

  const tabs = [
    { name: 'home', icon: LayoutDashboard, label: 'Home' },
    { name: 'chat', icon: MessageSquare, label: 'Chat' },
    { name: 'voice', icon: Mic, label: 'Voice' },
    { name: 'browser', icon: Globe, label: 'Browser' },
    { name: 'settings', icon: Settings, label: 'Settings' },
  ] as const;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => {
        const isActive = activeTab === route.name;
        const tabConfig = tabs.find(t => t.name === route.name);
        const Icon = tabConfig?.icon;
        return {
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            height: 64,
            paddingBottom: 8,
          },
          tabBarItemStyle: { paddingVertical: 4 },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '600',
            marginTop: 2,
          },
          tabBarIcon: ({ focused, color, size }) => (
            Icon ? <Icon size={size} color={color} strokeWidth={focused ? 3 : 2} /> : null
          ),
          headerShown: false,
        };
      }}
    >
      {tabs.map((tab) => (
        <Tab.Screen key={tab.name} name={tab.name} />
      ))}
    </Tab.Navigator>
  );
}