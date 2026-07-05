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
import Avatar from '@/components/ui/Avatar';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import ScreenHeader from '@/components/ui/ScreenHeader';
import CompatBars from '@/components/ui/CompatBars';
import { useAuth } from '@/lib/auth';
import { getOrCreateConversation } from '@/lib/conversations';
import { profilesCompatibility } from '@/lib/matching';
import { supabase } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';
import type { Profile } from '@/types/database';

export default function ProfilPublicScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, profile: myProfile } = useAuth();
  const me = session?.user.id;

  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [favoriteId, setFavoriteId] = useState<string | null>(null);
  const [contacting, setContacting] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    (async () => {
      const [{ data, error: profileError }, { data: fav }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', id).maybeSingle(),
        me
          ? supabase
              .from('favorites')
              .select('id')
              .eq('user_id', me)
              .eq('target_id', id)
              .eq('target_type', 'profile')
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      if (cancelled) return;
      if (profileError || !data) {
        setError("Ce profil n'existe plus.");
        return;
      }
      setProfile(data as Profile);
      setFavoriteId(fav?.id ?? null);
    })();

    return () => {
      cancelled = true;
    };
  }, [id, me]);

  const toggleFavorite = async () => {
    if (!me || !profile) return;
    if (favoriteId) {
      setFavoriteId(null);
      await supabase.from('favorites').delete().eq('id', favoriteId);
      return;
    }
    const { data } = await supabase
      .from('favorites')
      .insert({ user_id: me, target_id: profile.id, target_type: 'profile' })
      .select('id')
      .single();
    setFavoriteId(data?.id ?? null);
  };

  const contact = async () => {
    if (!me || !profile || contacting) return;
    setContacting(true);
    try {
      const conversationId = await getOrCreateConversation(me, profile.id);
      router.push(`/chat/${conversationId}`);
    } catch {
      setError('Impossible de démarrer la conversation. Réessaie.');
    } finally {
      setContacting(false);
    }
  };

  if (error && !profile) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScreenHeader title="Profil" />
        <View style={styles.center}>
          <Text style={styles.emptyText}>{error}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!profile) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScreenHeader title="Profil" />
        <View style={styles.center}>
          <ActivityIndicator color={colors.mint} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  const isMe = me === profile.id;
  // null si l'un des deux n'a pas complété le test 5 dimensions.
  const compat = myProfile && !isMe ? profilesCompatibility(myProfile, profile) : null;
  const tags = [
    ...(profile.matching_data?.lifestyle ?? []),
    ...(profile.matching_data?.personality ?? []),
    ...(profile.matching_data?.interests ?? []),
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <ScreenHeader
        title={profile.first_name ?? 'Profil'}
        right={
          !isMe ? (
            <Pressable onPress={toggleFavorite} hitSlop={12}>
              <Ionicons
                name={favoriteId ? 'heart' : 'heart-outline'}
                size={24}
                color={favoriteId ? colors.mint : colors.text}
              />
            </Pressable>
          ) : undefined
        }
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Avatar uri={profile.avatar_url} name={profile.first_name} size={96} />
          <Text style={styles.name}>{profile.first_name ?? 'Utilisateur'}</Text>
          <View style={styles.metaRow}>
            {profile.city ? <Text style={styles.meta}>📍 {profile.city}</Text> : null}
            {profile.role ? (
              <Badge label={profile.role === 'loueur' ? 'Loueur' : 'Locataire'} />
            ) : null}
            {profile.cert_level ? <Badge label={`✓ Certifié niv. ${profile.cert_level}`} /> : null}
          </View>
        </View>

        {!isMe ? (
          compat !== null ? (
            <Card style={styles.scoreCard}>
              <Text style={styles.scoreValue}>{compat.score}%</Text>
              <Text style={styles.scoreLabel}>de compatibilité avec toi</Text>
              <View style={styles.barsWrap}>
                <CompatBars breakdown={compat.breakdown} />
              </View>
            </Card>
          ) : (
            <Text style={styles.noCompat}>
              Compatibilité non disponible — test non complété
            </Text>
          )
        ) : null}

        {profile.bio ? (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Bio</Text>
            <Text style={styles.bio}>{profile.bio}</Text>
          </Card>
        ) : null}

        {profile.budget_max ? (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Budget max</Text>
            <Text style={styles.budget}>{profile.budget_max} € /mois</Text>
          </Card>
        ) : null}

        {tags.length > 0 ? (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Style de vie</Text>
            <View style={styles.tags}>
              {tags.map((tag) => (
                <Badge key={tag} label={tag} tone="muted" />
              ))}
            </View>
          </Card>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      {!isMe ? (
        <View style={styles.footer}>
          <Button title="Envoyer un message" onPress={contact} loading={contacting} />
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
    padding: spacing.lg,
    gap: spacing.md,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  header: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  name: {
    fontFamily: fonts.bold,
    fontSize: 24,
    color: colors.text,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  meta: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
  },
  scoreCard: {
    alignItems: 'center',
    gap: 2,
  },
  scoreValue: {
    fontFamily: fonts.bold,
    fontSize: 32,
    color: colors.mint,
  },
  scoreLabel: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  barsWrap: {
    alignSelf: 'stretch',
    marginTop: spacing.sm,
  },
  noCompat: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.text,
  },
  bio: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  budget: {
    fontFamily: fonts.bold,
    fontSize: 18,
    color: colors.mint,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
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
