import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Avatar from '@/components/ui/Avatar';
import Card from '@/components/ui/Card';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';
import type { Favorite, Listing, Profile } from '@/types/database';

interface FavoriteRow {
  favorite: Favorite;
  profile?: Pick<Profile, 'id' | 'first_name' | 'avatar_url' | 'city'>;
  listing?: Listing;
}

export default function FavorisScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const [rows, setRows] = useState<FavoriteRow[] | null>(null);

  const load = useCallback(async () => {
    if (!session) return;
    const { data } = await supabase
      .from('favorites')
      .select('*')
      .eq('user_id', session.user.id);

    const favorites = (data ?? []) as Favorite[];
    if (favorites.length === 0) {
      setRows([]);
      return;
    }

    const profileIds = favorites
      .filter((f) => f.target_type === 'profile')
      .map((f) => f.target_id);
    const listingIds = favorites
      .filter((f) => f.target_type === 'listing')
      .map((f) => f.target_id);

    const [{ data: profiles }, { data: listings }] = await Promise.all([
      profileIds.length
        ? supabase
            .from('profiles')
            .select('id, first_name, avatar_url, city')
            .in('id', profileIds)
        : Promise.resolve({ data: [] }),
      listingIds.length
        ? supabase.from('listings').select('*').in('id', listingIds)
        : Promise.resolve({ data: [] }),
    ]);

    const profileById = new Map(
      ((profiles ?? []) as FavoriteRow['profile'][]).map((p) => [p!.id, p!])
    );
    const listingById = new Map(((listings ?? []) as Listing[]).map((l) => [l.id, l]));

    setRows(
      favorites
        .map((favorite) => ({
          favorite,
          profile:
            favorite.target_type === 'profile'
              ? profileById.get(favorite.target_id)
              : undefined,
          listing:
            favorite.target_type === 'listing'
              ? listingById.get(favorite.target_id)
              : undefined,
        }))
        // On masque les favoris dont la cible a été supprimée.
        .filter((row) => row.profile || row.listing)
    );
  }, [session]);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async (favorite: Favorite) => {
    setRows((prev) => (prev ?? []).filter((r) => r.favorite.id !== favorite.id));
    await supabase.from('favorites').delete().eq('id', favorite.id);
  };

  const open = (row: FavoriteRow) => {
    if (row.listing) router.push(`/annonce/${row.listing.id}`);
    else if (row.profile) router.push(`/profil-public/${row.profile.id}`);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="Mes favoris" />

      {rows === null ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.mint} size="large" />
        </View>
      ) : rows.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyEmoji}>💚</Text>
          <Text style={styles.emptyTitle}>Aucun favori pour l'instant</Text>
          <Text style={styles.emptyText}>
            Ajoute des profils et des annonces en favoris pour les retrouver ici.
          </Text>
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item) => item.favorite.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable onPress={() => open(item)}>
              <Card style={styles.row}>
                {item.listing ? (
                  <>
                    <View style={styles.listingIcon}>
                      <Text style={styles.listingEmoji}>🏠</Text>
                    </View>
                    <View style={styles.info}>
                      <Text style={styles.name} numberOfLines={1}>
                        {item.listing.title}
                      </Text>
                      <Text style={styles.meta}>
                        📍 {item.listing.city} · {item.listing.rent} €/mois
                      </Text>
                    </View>
                  </>
                ) : (
                  <>
                    <Avatar
                      uri={item.profile?.avatar_url}
                      name={item.profile?.first_name}
                      size={48}
                    />
                    <View style={styles.info}>
                      <Text style={styles.name} numberOfLines={1}>
                        {item.profile?.first_name ?? 'Utilisateur'}
                      </Text>
                      {item.profile?.city ? (
                        <Text style={styles.meta}>📍 {item.profile.city}</Text>
                      ) : null}
                    </View>
                  </>
                )}
                <Pressable onPress={() => remove(item.favorite)} hitSlop={12}>
                  <Ionicons name="heart-dislike-outline" size={20} color={colors.textMuted} />
                </Pressable>
              </Card>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  list: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  listingIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.mintGlow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listingEmoji: {
    fontSize: 22,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.text,
  },
  meta: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  emptyEmoji: {
    fontSize: 48,
  },
  emptyTitle: {
    fontFamily: fonts.semibold,
    fontSize: 18,
    color: colors.text,
  },
  emptyText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
