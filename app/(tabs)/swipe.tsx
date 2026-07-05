import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import SwipeDeck, { Candidate, SwipeDirection } from '@/components/swipe/SwipeDeck';
import MatchOverlay from '@/components/swipe/MatchOverlay';
import Button from '@/components/ui/Button';
import { useAuth } from '@/lib/auth';
import { getOrCreateConversation } from '@/lib/conversations';
import { profilesCompatibility, sendSwipe, SwipeAction } from '@/lib/matching';
import { supabase } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';
import type { Listing, Profile } from '@/types/database';

const DIRECTION_TO_ACTION: Record<SwipeDirection, SwipeAction> = {
  left: 'pass',
  right: 'like',
  up: 'super',
};

const BOOST_RANK: Record<string, number> = { priority: 2, featured: 1 };

export default function SwipeScreen() {
  const router = useRouter();
  const { session, profile } = useAuth();
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [matched, setMatched] = useState<Profile | null>(null);

  const load = useCallback(async () => {
    if (!session || !profile) return;
    setError(null);
    setCandidates(null);

    // Le swipe est enregistré côté site sur le propriétaire de l'annonce :
    // on exclut donc les annonces des propriétaires déjà swipés.
    const { data: mySwipes } = await supabase
      .from('swipes')
      .select('swiped_id')
      .eq('swiper_id', session.user.id);
    const swipedOwners = new Set(
      ((mySwipes ?? []) as { swiped_id: string }[]).map((s) => s.swiped_id)
    );

    const { data, error: fetchError } = await supabase
      .from('listings')
      .select('*')
      .eq('is_active', true)
      .neq('owner_id', session.user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (fetchError) {
      setError('Impossible de charger les annonces. Vérifie ta connexion.');
      setCandidates([]);
      return;
    }

    const listings = ((data ?? []) as Listing[]).filter(
      (l) => !swipedOwners.has(l.owner_id)
    );

    // Profils des propriétaires : match éventuel + score de compatibilité.
    const ownerIds = [...new Set(listings.map((l) => l.owner_id))];
    const ownerById = new Map<string, Profile>();
    if (ownerIds.length) {
      const { data: owners } = await supabase
        .from('profiles')
        .select('*')
        .in('id', ownerIds);
      ((owners ?? []) as Profile[]).forEach((o) => ownerById.set(o.id, o));
    }

    const list: Candidate[] = listings
      .map((listing) => {
        const owner = ownerById.get(listing.owner_id) ?? null;
        // null si l'un des deux tests 5 dimensions manque — jamais de faux %.
        const compat = owner ? profilesCompatibility(profile, owner) : null;
        return { listing, owner, compat };
      })
      .sort((a, b) => {
        const boost =
          (BOOST_RANK[b.listing.boost_tier ?? ''] ?? 0) -
          (BOOST_RANK[a.listing.boost_tier ?? ''] ?? 0);
        if (boost !== 0) return boost;
        return (b.compat?.score ?? -1) - (a.compat?.score ?? -1);
      });

    setCandidates(list);
  }, [session, profile]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSwipe = useCallback(
    async (direction: SwipeDirection, candidate: Candidate) => {
      // Optimistic : le deck a déjà avancé, l'appel API se fait en arrière-plan.
      // Le swipe cible le propriétaire (l'API du site crée le match mutuel).
      const { match } = await sendSwipe(
        candidate.listing.owner_id,
        DIRECTION_TO_ACTION[direction]
      );
      if (match && candidate.owner) setMatched(candidate.owner);
    },
    []
  );

  const handleMessage = useCallback(async () => {
    if (!session || !matched) return;
    const other = matched;
    setMatched(null);
    try {
      const conversationId = await getOrCreateConversation(session.user.id, other.id);
      router.push(`/chat/${conversationId}`);
    } catch {
      // La conversation sera accessible depuis l'onglet Messages.
    }
  }, [session, matched, router]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.logo}>ISALY</Text>
        {profile?.city ? <Text style={styles.city}>📍 {profile.city}</Text> : null}
      </View>

      {candidates === null ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.mint} size="large" />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Button title="Réessayer" variant="ghost" onPress={load} style={styles.retry} />
        </View>
      ) : (
        <SwipeDeck candidates={candidates} onSwipe={handleSwipe} onRefresh={load} />
      )}

      <MatchOverlay
        profile={matched}
        onMessage={handleMessage}
        onContinue={() => setMatched(null)}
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
    paddingVertical: spacing.sm,
  },
  logo: {
    fontFamily: fonts.bold,
    fontSize: 18,
    letterSpacing: 4,
    color: colors.mint,
  },
  city: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textSecondary,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  errorText: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retry: {
    alignSelf: 'stretch',
  },
});
