import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, fonts, radius } from '@/lib/theme';

interface Props {
  label: string;
  tone?: 'mint' | 'muted';
  style?: ViewStyle;
}

export default function Badge({ label, tone = 'mint', style }: Props) {
  return (
    <View style={[styles.badge, tone === 'muted' && styles.muted, style]}>
      <Text style={[styles.label, tone === 'muted' && styles.labelMuted]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: 'rgba(16,185,129,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.4)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  muted: {
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.mint,
  },
  labelMuted: {
    color: colors.textSecondary,
  },
});
