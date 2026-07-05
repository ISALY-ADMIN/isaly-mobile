import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/lib/theme';
import type { UiBreakdown } from '@/lib/matching';

interface Props {
  breakdown: UiBreakdown;
  /** Variante compacte pour les cartes de swipe (barres plus fines). */
  compact?: boolean;
}

/** Les 4 barres de compatibilité, même mapping que le web. */
export default function CompatBars({ breakdown, compact = false }: Props) {
  const rows: Array<{ label: string; value: number | null }> = [
    { label: 'Mode de vie', value: breakdown.modeDeVie },
    { label: 'Budget', value: breakdown.budget },
    { label: 'Personnalité', value: breakdown.personnalite },
    { label: 'Intérêts', value: breakdown.interets },
  ];

  return (
    <View style={styles.container}>
      {rows.map((row) => (
        <View key={row.label} style={styles.row}>
          <Text style={[styles.label, compact && styles.labelCompact]}>{row.label}</Text>
          <View style={[styles.track, compact && styles.trackCompact]}>
            {row.value !== null ? (
              <View style={[styles.fill, { width: `${Math.min(100, Math.max(0, row.value))}%` }]} />
            ) : null}
          </View>
          <Text style={[styles.value, compact && styles.labelCompact]}>
            {row.value !== null ? `${row.value}%` : '—'}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.textSecondary,
    width: 88,
  },
  labelCompact: {
    fontSize: 11,
  },
  track: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  trackCompact: {
    height: 4,
  },
  fill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: colors.mint,
  },
  value: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.text,
    width: 38,
    textAlign: 'right',
  },
});
