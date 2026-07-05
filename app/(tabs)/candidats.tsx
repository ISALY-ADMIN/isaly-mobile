import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Avatar from '@/components/ui/Avatar';
import Badge from '@/components/ui/Badge';
import { useAuth } from '@/lib/auth';
import { profileCompletionRatio } from '@/lib/dossier';
import { profilesCompatibility } from '@/lib/matching';
import { supabase } from '@/lib/supabase';
import { colors, fonts, radius, spacing } from '@/lib/theme';
import type { Profile } from '@/types/database';

interface Candidate {
  profile: Profile;
  likedAt: string;
  isSuper: boolean;
}

/**
 * Candidats = personnes ayant liké le loueur (swipes direction right/super,
 * même source que le compteur « likes reçus » du dashboard web).
 */
export default function CandidatsScreen() {
  const router = useRouter();
  const { session, profile: myProfile } = useAuth();
  const userId = session?.user.id;

  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    const { data: swipes } = await supabase
      .from('swipes')
      .select('swiper_id, direction, created_at')
      .eq('swiped_id', userId)
      .in('direction', ['right', 'super'])
      .order('created_at', { ascending: false });

    const rows = swipes ?? [];
    const swiperIds = [...new Set(rows.map((s) => s.swiper_id as string).filter(Boolean))];
    if (swiperIds.length === 0) {
      setCandidates([]);
      setLoaded(true);
      return;
    }

    const { data: profiles } = await supabase
      .from('profiles')
      .select('*')
      .in('id', swiperIds);
    const byId = new Map((profiles ?? []).map((p) => [p.id as string, p as Profile]));

    setCandidates(
      rows
        .map((s) => {
          const p = byId.get(s.swiper_id as string);
          return p
            ? {
                profile: p,
                likedAt: s.created_at as string,
                isSuper: s.direction === 'super',
              }
            : null;
        })
        .filter((c): c is Candidate => c !== null)
    );
    setLoaded(true);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const renderItem = ({ item }: { item: Candidate }) => {
    const { profile } = item;
    const compat = myProfile ? profilesCompatibility(myProfile, profile) : null;
    const completion = Math.round(profileCompletionRatio(profile) * 100);
    const certified = (profile.cert_level ?? 0) >= 2;

    return (
      <Pressable onPress={() => router.push(`/profil-public/${profile.id}`)}>
        {({ pressed }) => (
          <View style={[styles.card, pressed && styles.pressed]}>
            <Avatar uri={profile.avatar_url} name={profile.first_name} size={56} />
            <View style={styles.body}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {profile.first_name ?? 'Candidat'}
                </Text>
                {item.isSuper ? <Text style={styles.super}>⭐</Text> : null}
              </View>
              <Text style={styles.meta} numberOfLines={1}>
                {profile.city ? `📍 ${profile.city}` : 'Ville non renseignée'}
                {profile.budget_max ? ` · ${profile.budget_max} €/mois` : ''}
              </Text>
              <View style={styles.badges}>
                {certified ? (
                  <Badge label="✓ Vérifié" />
                ) : (
                  <Badge label={`Dossier ${completion}%`} tone="muted" />
                )}
              </View>
            </View>
            <View style={styles.right}>
              {compat !== null ? (
                <View style={styles.compat}>
                  <Text style={styles.compatValue}>{compat.score}%</Text>
                  <Text style={styles.compatLabel}>compat.</Text>
                </View>
              ) : (
                <View style={styles.compat}>
                  <Text style={styles.compatMissing}>—</Text>
                  <Text style={styles.compatLabel}>test absent</Text>
                </View>
              )}
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </View>
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.screenTitle}>Candidats</Text>
        <Text style={styles.screenSubtitle}>
          {candidates.length} personne{candidates.length > 1 ? 's' : ''} intéressée
          {candidates.length > 1 ? 's' : ''} par tes annonces
        </Text>
      </View>

      <FlatList
        data={candidates}
        keyExtractor={(c) => c.profile.id + c.likedAt}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          loaded ? (
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>👀</Text>
              <Text style={styles.emptyTitle}>Pas encore de candidats</Text>
              <Text style={styles.emptyText}>
                Les personnes qui likent tes annonces apparaîtront ici, avec leur
                compatibilité et leur niveau de dossier.
              </Text>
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
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: 2,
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
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.card,
    padding: spacing.md,
  },
  pressed: {
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  body: {
    flex: 1,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.text,
  },
  super: {
    fontSize: 14,
  },
  meta: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  badges: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: 2,
  },
  right: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  compat: {
    alignItems: 'center',
  },
  compatValue: {
    fontFamily: fonts.bold,
    fontSize: 17,
    color: colors.mint,
  },
  compatMissing: {
    fontFamily: fonts.bold,
    fontSize: 17,
    color: colors.textMuted,
  },
  compatLabel: {
    fontFamily: fonts.regular,
    fontSize: 10,
    color: colors.textMuted,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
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
});
