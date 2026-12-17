import { MD3LightTheme } from 'react-native-paper';

export const Colors = {
  primary: '#0F766E', // Deep Emerald Teal
  primaryDark: '#115E59',
  primaryLight: '#CCFBF1',
  primarySoft: '#F0FDFA',
  accent: '#1D4ED8', // Royal Indigo
  accentLight: '#DBEAFE',
  whatsappGreen: '#075E54',
  whatsappTeal: '#128C7E',
  whatsappChatBg: '#EFEAE2',
  whatsappBubbleSent: '#DCF8C6',
  whatsappBubbleWhite: '#FFFFFF',
  success: '#15803D',
  successLight: '#DCFCE7',
  warning: '#B45309',
  warningLight: '#FEF3C7',
  danger: '#DC2626',
  dangerLight: '#FEE2E2',
  background: '#F4F6F8',
  surface: '#FFFFFF',
  surfaceVariant: '#F1F5F9',
  border: '#E2E8F0',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  white: '#FFFFFF',
};

export const AppTheme = {
  ...MD3LightTheme,
  roundness: 14,
  colors: {
    ...MD3LightTheme.colors,
    primary: Colors.primary,
    onPrimary: Colors.white,
    primaryContainer: Colors.primaryLight,
    onPrimaryContainer: Colors.primaryDark,
    secondary: Colors.accent,
    secondaryContainer: Colors.accentLight,
    background: Colors.background,
    surface: Colors.surface,
    surfaceVariant: Colors.surfaceVariant,
    error: Colors.danger,
    onSurface: Colors.textPrimary,
    onSurfaceVariant: Colors.textSecondary,
    outline: Colors.border,
  },
};
