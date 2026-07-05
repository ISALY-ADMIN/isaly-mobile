import React, { useCallback, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors, fonts, gradients, radius, spacing } from '@/lib/theme';
import type { Listing } from '@/types/database';

/** Places affichées « X/Y » avec le même fallback que le dashboard web. */
function occupancy(listing: Listing): string {
  const current = listing.occupants_current ?? 1;
  const total =
    listing.capacity_total ??
    Math.max(current + (listing.rooms_available ?? 1), current);
  return `${current}/${total}`;
}

function boostActive(listing: Listing): boolean {
  if (!listing.boost_tier || listing.boost_tier === 'standard') return false;
  if (!listing.boost_expires_at) return true;
  return new Date(listing.boost_expires_at).getTime() > Date.now();
}

export default function MesAnnoncesScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user.id;

  const [listings, setListings] = useState<Listing[]>([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    const { data } = await supabase
      .from('listings')
      .select('*')
      .eq('owner_id', userId)
      .order('created_at', { ascending: false });
    setListings((data as Listing[] | null) ?? []);
    setLoaded(true);
  }, [userId]);

  // Recharge au focus : une annonce créée/éditée apparaît au retour du formulaire.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const toggleActive = async (listing: Listing) => {
    // Optimistic update, rollback si erreur.
    setListings((prev) =>
      prev.map((l) => (l.id === listing.id ? { ...l, is_active: !l.is_active } : l))
    );
    const { error } = await supabase
      .from('listings')
      .update({ is_active: !listing.is_active })
      .eq('id', listing.id);
    if (error) {
      setListings((prev) =>
        prev.map((l) => (l.id === listing.id ? { ...l, is_active: listing.is_active } : l))
      );
    }
  };

  const renderItem = ({ item }: { item: Listing }) => {
    const photo = item.photos?.[0];
    return (
      <View style={styles.card}>
        <Pressable
          style={({ pressed }) => [styles.cardMain, pressed && styles.pressed]}
          onPress={() => router.push(`/annonce-form?id=${item.id}`)}
        >
          {photo ? (
            <Image source={{ uri: photo }} style={styles.photo} contentFit="cover" />
          ) : (
            <LinearGradient colors={gradients.avatarFallback} style={styles.photo}>
              <Text style={styles.noPhoto}>🏠</Text>
            </LinearGradient>
          )}
          <View style={styles.cardBody}>
            <Text style={styles.title} numberOfLines={1}>
              {item.title || `Colocation à ${item.city}`}
            </Text>
            <Text style={styles.meta}>
              📍 {item.city} · {item.rent} €/mois · {occupancy(item)} places
            </Text>
            <View style={styles.badges}>
              <Badge
                label={item.is_active ? 'Active' : 'Inactive'}
                tone={item.is_active ? 'mint' : 'muted'}
              />
              {boostActive(item) ? <Badge label="🚀 Boost" /> : null}
            </View>
          </View>
          <Ionicons name="create-outline" size={20} color={colors.textSecondary} />
        </Pressable>
        <View style={styles.cardFooter}>
          <Text style={styles.footerLabel}>
            {item.is_active ? 'Visible dans les recherches' : 'Masquée des recherches'}
          </Text>
          <Switch
            value={item.is_active}
            onValueChange={() => toggleActive(item)}
            trackColor={{ false: colors.cardBorder, true: colors.mintDark }}
            thumbColor={item.is_active ? colors.mint : colors.textSecondary}
          />
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.screenTitle}>Mes annonces</Text>
          <Text style={styles.screenSubtitle}>
            {listings.length} annonce{listings.length > 1 ? 's' : ''} publiée
            {listings.length > 1 ? 's' : ''}
          </Text>
        </View>
        <Pressable style={styles.addButton} onPress={() => router.push('/annonce-form')}>
          <Ionicons name="add" size={22} color="#0A0A0A" />
        </Pressable>
      </View>

      <FlatList
        data={listings}
        keyExtractor={(l) => l.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          loaded ? (
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>🏠</Text>
              <Text style={styles.emptyTitle}>Aucune annonce pour l'instant</Text>
              <Text style={styles.emptyText}>
                Publie ta première annonce pour trouver des colocataires
              </Text>
              <Button
                title="Publier une annonce"
                onPress={() => router.push('/annonce-form')}
                style={styles.emptyButton}
              />
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  screenTitle: {
    fontFamily: fonts.bold,
    fontSize: 24,
    color: colors.text,
  },
  screenSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  cardMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  photo: {
    width: 72,
    height: 72,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noPhoto: {
    fontSize: 28,
  },
  cardBody: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.text,
  },
  meta: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  badges: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
  },
  footerLabel: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  pressed: {
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
  },
  emptyEmoji: {
    fontSize: 48,
  },
  emptyTitle: {
    fontFamily: fonts.semibold,
    fontSize: 17,
    color: colors.text,
  },
  emptyText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  emptyButton: {
    marginTop: spacing.md,
    alignSelf: 'stretch',
  },
});
