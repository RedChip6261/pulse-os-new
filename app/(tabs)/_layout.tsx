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

// Screen components are auto-resolved from app/(tabs)/*.tsx files by Expo Router

export default function TabLayout() {
  const colors = useColors();
  const activeTab = useStore((s) => s.activeTab);
  const setActiveTab = useStore((s) => s.setActiveTab);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => {
        const isActive = activeTab === route.name;
        const icons: Record<string, any> = {
          home: LayoutDashboard,
          chat: MessageSquare,
          voice: Mic,
          browser: Globe,
          settings: Settings,
        };
        const Icon = icons[route.name];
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
      <Tab.Screen name="home" options={{ title: 'Home' }} />
      <Tab.Screen name="chat" options={{ title: 'Chat' }} />
      <Tab.Screen name="voice" options={{ title: 'Voice' }} />
      <Tab.Screen name="browser" options={{ title: 'Browser' }} />
      <Tab.Screen name="settings" options={{ title: 'Settings' }} />
    </Tab.Navigator>
  );
}