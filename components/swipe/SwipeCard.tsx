import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Badge from '@/components/ui/Badge';
import CompatBars from '@/components/ui/CompatBars';
import { colors, fonts, gradients, spacing } from '@/lib/theme';
import type { ProfileCompatibility } from '@/lib/matching';
import type { Listing } from '@/types/database';

interface Props {
  listing: Listing;
  /** Compatibilité avec le propriétaire (null si test non complété). */
  compat: ProfileCompatibility | null;
}

/** Carte du deck : photo de l'annonce plein cadre + infos en overlay bas. */
export default function SwipeCard({ listing, compat }: Props) {
  const photo = listing.photos?.[0] ?? null;
  const city = listing.neighborhood
    ? `${listing.city} · ${listing.neighborhood}`
    : listing.city;

  return (
    <View style={styles.card}>
      {photo ? (
        <Image
          source={{ uri: photo }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={200}
          cachePolicy="memory-disk"
        />
      ) : (
        <LinearGradient
          colors={gradients.avatarFallback}
          style={[StyleSheet.absoluteFill, styles.fallback]}
        >
          <Text style={styles.fallbackEmoji}>🏠</Text>
        </LinearGradient>
      )}

      <LinearGradient colors={gradients.photo} style={styles.overlay}>
        <View style={styles.badgeRow}>
          {compat !== null ? <Badge label={`${compat.score}% compatible`} /> : null}
          {listing.boost_tier && listing.boost_tier !== 'standard' ? (
            <Badge label="⚡ Boostée" />
          ) : null}
        </View>
        <Text style={styles.title} numberOfLines={2}>
          {listing.title || `Colocation à ${listing.city}`}
        </Text>
        <Text style={styles.price}>
          {listing.rent} €<Text style={styles.priceUnit}> /mois</Text>
        </Text>
        <View style={styles.metaRow}>
          <Text style={styles.meta}>📍 {city}</Text>
          {listing.surface ? <Text style={styles.meta}>📐 {listing.surface} m²</Text> : null}
          {listing.rooms_available ? (
            <Text style={styles.meta}>
              🛏 {listing.rooms_available} ch.
            </Text>
          ) : null}
        </View>
        {listing.description ? (
          <Text style={styles.description} numberOfLines={2}>
            {listing.description}
          </Text>
        ) : null}

        {compat !== null ? (
          <CompatBars breakdown={compat.breakdown} compact />
        ) : (
          <Text style={styles.noCompat}>Compatibilité non disponible</Text>
        )}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackEmoji: {
    fontSize: 96,
  },
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.lg,
    paddingTop: spacing.xxl,
    gap: spacing.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 24,
    color: colors.text,
  },
  price: {
    fontFamily: fonts.bold,
    fontSize: 20,
    color: colors.mint,
  },
  priceUnit: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  meta: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textSecondary,
  },
  description: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
  },
  noCompat: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
});
