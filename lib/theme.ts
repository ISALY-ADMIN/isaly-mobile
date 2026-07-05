export const colors = {
  bg: '#0A0A0A',
  mint: '#10B981',
  mintDark: '#059669',
  mintGlow: 'rgba(16,185,129,0.15)',
  card: 'rgba(255,255,255,0.04)',
  cardBorder: 'rgba(255,255,255,0.08)',
  inputBg: 'rgba(255,255,255,0.05)',
  text: '#FFFFFF',
  textSecondary: 'rgba(255,255,255,0.5)',
  textMuted: 'rgba(255,255,255,0.25)',
  danger: '#EF4444',
  indigo: '#6366F1',
  overlay: 'rgba(10,10,10,0.95)',
} as const;

export const gradients = {
  cta: ['#10B981', '#059669'] as const,
  photo: ['transparent', 'rgba(0,0,0,0.9)'] as const,
  avatarFallback: ['#10B981', '#065F46'] as const,
};

export const radius = {
  card: 16,
  button: 12,
  input: 12,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const fonts = {
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semibold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
} as const;

export const typography = {
  title: { fontFamily: fonts.bold, fontSize: 28, color: colors.text },
  subtitle: { fontFamily: fonts.regular, fontSize: 16, color: colors.textSecondary },
  body: { fontFamily: fonts.regular, fontSize: 15, color: colors.text },
  caption: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary },
} as const;
