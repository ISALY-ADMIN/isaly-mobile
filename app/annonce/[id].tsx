import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import PhotoGallery from '@/components/listings/PhotoGallery';
import Avatar from '@/components/ui/Avatar';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { useAuth } from '@/lib/auth';
import { getOrCreateConversation } from '@/lib/conversations';
import { supabase } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';
import type { Listing, Profile } from '@/types/database';

type Owner = Pick<Profile, 'id' | 'first_name' | 'avatar_url' | 'cert_level'>;

export default function AnnonceScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const me = session?.user.id;

  const [listing, setListing] = useState<Listing | null>(null);
  const [owner, setOwner] = useState<Owner | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [favoriteId, setFavoriteId] = useState<string | null>(null);
  const [contacting, setContacting] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    (async () => {
      const { data, error: listingError } = await supabase
        .from('listings')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (cancelled) return;
      if (listingError || !data) {
        setError("Cette annonce n'existe plus.");
        return;
      }
      const l = data as Listing;
      setListing(l);

      const [{ data: ownerData }, { data: fav }] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, first_name, avatar_url, cert_level')
          .eq('id', l.owner_id)
          .maybeSingle(),
        me
          ? supabase
              .from('favorites')
              .select('id')
              .eq('user_id', me)
              .eq('target_id', l.id)
              .eq('target_type', 'listing')
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      if (cancelled) return;
      setOwner((ownerData as Owner | null) ?? null);
      setFavoriteId(fav?.id ?? null);
    })();

    return () => {
      cancelled = true;
    };
  }, [id, me]);

  const toggleFavorite = async () => {
    if (!me || !listing) return;
    if (favoriteId) {
      setFavoriteId(null);
      await supabase.from('favorites').delete().eq('id', favoriteId);
      return;
    }
    const { data } = await supabase
      .from('favorites')
      .insert({ user_id: me, target_id: listing.id, target_type: 'listing' })
      .select('id')
      .single();
    setFavoriteId(data?.id ?? null);
  };

  const contactOwner = async () => {
    if (!me || !listing || contacting) return;
    setContacting(true);
    try {
      const conversationId = await getOrCreateConversation(me, listing.owner_id);
      router.push(`/chat/${conversationId}`);
    } catch {
      setError('Impossible de contacter le loueur. Réessaie.');
    } finally {
      setContacting(false);
    }
  };

  if (error && !listing) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScreenHeader title="Annonce" />
        <View style={styles.center}>
          <Text style={styles.emptyText}>{error}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!listing) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScreenHeader title="Annonce" />
        <View style={styles.center}>
          <ActivityIndicator color={colors.mint} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  const isMine = me === listing.owner_id;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <ScreenHeader
        title={listing.title}
        right={
          <Pressable onPress={toggleFavorite} hitSlop={12}>
            <Ionicons
              name={favoriteId ? 'heart' : 'heart-outline'}
              size={24}
              color={favoriteId ? colors.mint : colors.text}
            />
          </Pressable>
        }
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <PhotoGallery photos={listing.photos ?? []} />

        <View style={styles.body}>
          <Text style={styles.title}>{listing.title}</Text>
          <Text style={styles.price}>
            {listing.rent} €<Text style={styles.priceUnit}> /mois</Text>
          </Text>

          <View style={styles.badges}>
            <Badge label={`📍 ${listing.city}`} tone="muted" />
            {listing.surface ? <Badge label={`${listing.surface} m²`} tone="muted" /> : null}
            {listing.rooms_available ? (
              <Badge
                label={`${listing.rooms_available} chambre${listing.rooms_available > 1 ? 's' : ''}`}
                tone="muted"
              />
            ) : null}
            {listing.boost_tier && listing.boost_tier !== 'standard' ? (
              <Badge label="⚡ Boostée" />
            ) : null}
          </View>

          {listing.description ? (
            <Card style={styles.descriptionCard}>
              <Text style={styles.sectionTitle}>Description</Text>
              <Text style={styles.description}>{listing.description}</Text>
            </Card>
          ) : null}

          {owner ? (
            <Pressable onPress={() => router.push(`/profil-public/${owner.id}`)}>
              <Card style={styles.ownerCard}>
                <Avatar uri={owner.avatar_url} name={owner.first_name} size={48} />
                <View style={styles.ownerInfo}>
                  <Text style={styles.ownerName}>{owner.first_name ?? 'Loueur'}</Text>
                  <Text style={styles.ownerRole}>
                    {owner.cert_level ? `Certifié niveau ${owner.cert_level}` : 'Loueur'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </Card>
            </Pressable>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      </ScrollView>

      {!isMine ? (
        <View style={styles.footer}>
          <Button title="Contacter le loueur" onPress={contactOwner} loading={contacting} />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    paddingBottom: spacing.lg,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  body: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 22,
    color: colors.text,
  },
  price: {
    fontFamily: fonts.bold,
    fontSize: 24,
    color: colors.mint,
  },
  priceUnit: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  descriptionCard: {
    gap: spacing.sm,
  },
  sectionTitle: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.text,
  },
  description: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  ownerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  ownerInfo: {
    flex: 1,
    gap: 2,
  },
  ownerName: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.text,
  },
  ownerRole: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  emptyText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  error: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.danger,
    textAlign: 'center',
  },
  footer: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
  },
});
