/**
 * Pulse OS — Theme Hook
 * Dark/light/system theme with CSS-in-JS colors.
 */

import { useColorScheme } from 'react-native';
import { useStore } from '@/store';
import { useMemo } from 'react';
import type { ThemeMode } from '@/types';

const LIGHT_COLORS = {
  bg: '#F8FAFC',
  surface: '#FFFFFF',
  surface2: '#F1F5F9',
  surface3: '#E2E8F0',
  border: '#E2E8F0',
  text: '#0F172A',
  textSecondary: '#475569',
  muted: '#94A3B8',
  accent: '#6366F1',
  accentLight: 'rgba(99, 102, 241, 0.16)',
  cyan: '#06B6D4',
  good: '#10B981',
  warn: '#F59E0B',
  danger: '#EF4444',
  purple: '#A855F7',
  pink: '#EC4899',
  orange: '#F97316',
  // Semantic
  primary: '#6366F1',
  secondary: '#64748B',
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  info: '#06B6D4',
};

const DARK_COLORS = {
  bg: '#0A0E17',
  surface: '#111622',
  surface2: '#182032',
  surface3: '#1F293B',
  border: '#1F293B',
  text: '#F8FAFC',
  textSecondary: '#CBD5E1',
  muted: '#64748B',
  accent: '#818CF8',
  accentLight: 'rgba(129, 140, 248, 0.16)',
  cyan: '#22D3EE',
  good: '#34D399',
  warn: '#FBBF24',
  danger: '#F87171',
  purple: '#C084FC',
  pink: '#F472B6',
  orange: '#FB923C',
  // Semantic
  primary: '#818CF8',
  secondary: '#94A3B8',
  success: '#34D399',
  warning: '#FBBF24',
  error: '#F87171',
  info: '#22D3EE',
};

export function useColors() {
  const systemScheme = useColorScheme();
  const theme = useStore((s) => s.settings.theme);

  return useMemo(() => {
    const effectiveTheme: 'light' | 'dark' = theme === 'system'
      ? (systemScheme || 'dark')
      : theme;

    return effectiveTheme === 'light' ? LIGHT_COLORS : DARK_COLORS;
  }, [systemScheme, theme]);
}

export function useThemeMode(): { theme: ThemeMode; toggleTheme: () => void; setTheme: (t: ThemeMode) => void } {
  const theme = useStore((s) => s.settings.theme);
  const updateSettings = useStore((s) => s.updateSettings);

  const toggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : theme === 'light' ? 'system' : 'dark';
    updateSettings({ theme: next });
  };

  const setTheme = (t: ThemeMode) => updateSettings({ theme: t });

  return { theme, toggleTheme, setTheme };
}

// Spacing scale
export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

// Border radius scale
export const RADIUS = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  full: 9999,
};

// Shadow presets
export const SHADOWS = {
  none: {},
  sm: { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  md: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  lg: { shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  xl: { shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 },
  glow: (color: string) => ({ shadowColor: color, shadowOpacity: 0.4, shadowRadius: 20, shadowOffset: { width: 0, height: 0 }, elevation: 10 }),
};

// Animation presets
export const ANIMATION = {
  fast: { duration: 150, easing: 'ease-out' },
  normal: { duration: 250, easing: 'ease-in-out' },
  slow: { duration: 400, easing: 'ease-in-out' },
  spring: { damping: 15, stiffness: 150 },
  bouncy: { damping: 10, stiffness: 200 },
};

// Typography scale
export const TYPOGRAPHY = {
  display: { fontSize: 40, fontWeight: '800' as const, lineHeight: 48, letterSpacing: -0.5 },
  h1: { fontSize: 32, fontWeight: '700' as const, lineHeight: 40, letterSpacing: -0.3 },
  h2: { fontSize: 24, fontWeight: '700' as const, lineHeight: 32, letterSpacing: -0.2 },
  h3: { fontSize: 20, fontWeight: '600' as const, lineHeight: 28 },
  h4: { fontSize: 18, fontWeight: '600' as const, lineHeight: 24 },
  body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 24 },
  bodyStrong: { fontSize: 16, fontWeight: '600' as const, lineHeight: 24 },
  caption: { fontSize: 14, fontWeight: '400' as const, lineHeight: 20 },
  captionStrong: { fontSize: 14, fontWeight: '600' as const, lineHeight: 20 },
  small: { fontSize: 12, fontWeight: '400' as const, lineHeight: 16 },
  smallStrong: { fontSize: 12, fontWeight: '600' as const, lineHeight: 16 },
  tiny: { fontSize: 10, fontWeight: '400' as const, lineHeight: 14 },
  mono: { fontSize: 13, fontWeight: '400' as const, lineHeight: 20, fontFamily: 'monospace' },
  monoSmall: { fontSize: 11, fontWeight: '400' as const, lineHeight: 16, fontFamily: 'monospace' },
};

// Z-index scale
export const Z_INDEX = {
  base: 0,
  dropdown: 100,
  sticky: 200,
  modal: 300,
  popover: 400,
  tooltip: 500,
  toast: 600,
  overlay: 1000,
};