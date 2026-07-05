import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Button from '@/components/ui/Button';
import { useAuth } from '@/lib/auth';
import { getOrCreateConversation } from '@/lib/conversations';
import { profilesCompatibility, type ProfileCompatibility } from '@/lib/matching';
import { supabase } from '@/lib/supabase';
import { colors, fonts, gradients, radius, spacing } from '@/lib/theme';
import type { Listing, Profile } from '@/types/database';

// ─── Helpers ───────────────────────────────────────────────────────────────────

/** Minuscules + accents retirés (diacritiques U+0300-U+036F), matching tolérant. */
function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

function occupancy(l: Listing): { current: number; total: number } {
  const current = l.occupants_current ?? 1;
  const total = l.capacity_total ?? Math.max(current + (l.rooms_available ?? 1), current);
  return { current, total };
}

function isBoosted(l: Listing): boolean {
  if (!l.boost_tier || l.boost_tier === 'standard') return false;
  if (!l.boost_expires_at) return true;
  return new Date(l.boost_expires_at).getTime() > Date.now();
}

type PpcOption = 0 | 1 | 2 | 3; // 0 = off, 1 = « 1 seul », 2 = « 2 max », 3 = « 3+ »

function ppcMatches(l: Listing, ppc: PpcOption): boolean {
  if (ppc === 0) return false;
  const rooms = l.rooms_available ?? 0;
  if (!l.capacity_total || rooms <= 0) return false;
  const ratio = l.capacity_total / rooms;
  if (ppc === 1) return ratio <= 1;
  if (ppc === 2) return ratio <= 2;
  return ratio >= 3;
}

interface Checks {
  meuble: boolean;
  dispo: boolean;
  boost: boolean;
  compat: boolean;
  animaux: boolean;
  nonFumeur: boolean;
}

const NO_CHECKS: Checks = {
  meuble: false,
  dispo: false,
  boost: false,
  compat: false,
  animaux: false,
  nonFumeur: false,
};

interface ScoredResult {
  listing: Listing;
  compat: ProfileCompatibility | null;
  score: number;
}

// ─── Petits composants ─────────────────────────────────────────────────────────

function Skeleton({ height, style }: { height: number; style?: ViewStyle }) {
  const opacity = useSharedValue(0.4);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: 700 }), -1, true);
  }, [opacity]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[styles.skeleton, { height }, animated, style]} />;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Checkbox custom : carré 18 px, checkmark blanc, scale 0.95 au press. */
function CheckBox({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      onPressIn={() => {
        scale.value = withTiming(0.95, { duration: 80 });
      }}
      onPressOut={() => {
        scale.value = withTiming(1, { duration: 120 });
      }}
      onPress={onToggle}
      style={[styles.checkRow, animated]}
    >
      <View style={[styles.checkBox, checked && styles.checkBoxChecked]}>
        {checked ? <Ionicons name="checkmark" size={14} color="#fff" /> : null}
      </View>
      <Text style={[styles.checkLabel, checked && styles.checkLabelChecked]}>{label}</Text>
    </AnimatedPressable>
  );
}

// ─── Écran ─────────────────────────────────────────────────────────────────────

const ROOMS_OPTIONS = [0, 1, 2, 3] as const;

export default function RechercheScreen() {
  const router = useRouter();
  const { session, profile } = useAuth();
  const me = session?.user.id;

  // Données brutes
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [owners, setOwners] = useState<Map<string, Profile>>(new Map());
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Filtres stricts : ville + budget uniquement
  const [city, setCity] = useState('');
  const [budget, setBudget] = useState('');
  // Critères de tri (pas d'exclusion)
  const [roomsMin, setRoomsMin] = useState<(typeof ROOMS_OPTIONS)[number]>(0);
  const [checks, setChecks] = useState<Checks>(NO_CHECKS);
  const [ppc, setPpc] = useState<PpcOption>(0);
  // Recherche libre (debounce 400 ms)
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  // Autocomplete ville
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [contactingId, setContactingId] = useState<string | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);

  // ── Fetch (une seule requête large ; tri/scoring côté client) ──
  const load = useCallback(async () => {
    if (!me) return;
    setError(null);

    const [listingsRes, favRes] = await Promise.all([
      supabase
        .from('listings')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(200),
      supabase
        .from('favorites')
        .select('target_id')
        .eq('user_id', me)
        .eq('target_type', 'listing'),
    ]);

    if (listingsRes.error) {
      console.error('[ISALY] Fetch listings échoué :', JSON.stringify(listingsRes.error));
      setError('Impossible de charger les annonces. Vérifie ta connexion.');
      setListings([]);
      return;
    }

    const rows = (listingsRes.data ?? []) as Listing[];
    setFavoriteIds(new Set((favRes.data ?? []).map((f) => f.target_id as string)));

    // Profils des propriétaires pour la compatibilité réelle.
    const ownerIds = [...new Set(rows.map((l) => l.owner_id).filter(Boolean))];
    const map = new Map<string, Profile>();
    if (ownerIds.length > 0) {
      const { data: ownerRows, error: ownersError } = await supabase
        .from('profiles')
        .select('*')
        .in('id', ownerIds);
      if (ownersError) {
        console.error('[ISALY] Fetch owners échoué :', JSON.stringify(ownersError));
      }
      ((ownerRows ?? []) as Profile[]).forEach((o) => map.set(o.id, o));
    }
    setOwners(map);
    setListings(rows);
  }, [me]);

  useEffect(() => {
    load();
  }, [load]);

  // ── Debounce de la recherche libre ──
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 400);
    return () => clearTimeout(t);
  }, [q]);

  // ── Autocomplete villes (dès 2 caractères) ──
  useEffect(() => {
    if (city.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data, error: sugError } = await supabase
        .from('listings')
        .select('city')
        .ilike('city', `${city.trim()}%`)
        .limit(50);
      if (cancelled) return;
      if (sugError) {
        console.error('[ISALY] Autocomplete villes échoué :', JSON.stringify(sugError));
        return;
      }
      const distinct = [...new Set((data ?? []).map((r) => r.city as string).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b))
        .slice(0, 8);
      setSuggestions(distinct);
    })();
    return () => {
      cancelled = true;
    };
  }, [city]);

  // ── Scoring + tri ──
  const results = useMemo<ScoredResult[]>(() => {
    if (!listings) return [];
    const budgetMax = parseInt(budget, 10) || 0;
    const nCity = normalize(city.trim());
    const words = normalize(debouncedQ.trim()).split(/\s+/).filter(Boolean);

    return listings
      // Filtres stricts : ville et budget uniquement.
      .filter((l) => {
        if (nCity && !normalize(l.city ?? '').includes(nCity)) return false;
        if (budgetMax > 0 && l.rent > budgetMax) return false;
        return true;
      })
      .map((l) => {
        const owner = l.owner_id ? owners.get(l.owner_id) : undefined;
        const compat = profile && owner ? profilesCompatibility(profile, owner) : null;
        const boosted = isBoosted(l);
        const places = occupancy(l);

        let score = 0;
        if (boosted) score += 50;
        if (compat) score += compat.score;
        // Checkboxes cochées : +20 par critère qui matche.
        if (checks.meuble && l.meuble === true) score += 20;
        if (checks.dispo && places.total - places.current > 0) score += 20;
        if (checks.boost && boosted) score += 20;
        if (checks.compat && compat !== null) score += 20;
        if (checks.animaux && l.animaux_ok === true) score += 20;
        if (checks.nonFumeur && l.non_fumeur === true) score += 20;
        if (ppcMatches(l, ppc)) score += 20;
        if (roomsMin > 0 && (l.rooms_available ?? 0) >= roomsMin) score += 20;

        // Recherche libre : title +30/mot, description +10/mot, city +20.
        if (words.length > 0) {
          const nTitle = normalize(l.title ?? '');
          const nDesc = normalize(l.description ?? '');
          const nLCity = normalize(l.city ?? '');
          let cityHit = false;
          for (const w of words) {
            if (nTitle.includes(w)) score += 30;
            if (nDesc.includes(w)) score += 10;
            if (nLCity.includes(w)) cityHit = true;
          }
          if (cityHit) score += 20;
        }

        return { listing: l, compat, score };
      })
      .sort(
        (a, b) =>
          b.score - a.score ||
          (b.listing.created_at ?? '').localeCompare(a.listing.created_at ?? '')
      );
  }, [listings, owners, profile, city, budget, debouncedQ, checks, ppc, roomsMin]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const clearAll = () => {
    setCity('');
    setBudget('');
    setRoomsMin(0);
    setChecks(NO_CHECKS);
    setPpc(0);
    setQ('');
  };

  const toggleFavorite = async (listingId: string) => {
    if (!me) return;
    const isFav = favoriteIds.has(listingId);
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (isFav) next.delete(listingId);
      else next.add(listingId);
      return next;
    });
    if (isFav) {
      await supabase
        .from('favorites')
        .delete()
        .eq('user_id', me)
        .eq('target_id', listingId)
        .eq('target_type', 'listing');
    } else {
      await supabase
        .from('favorites')
        .insert({ user_id: me, target_id: listingId, target_type: 'listing' });
    }
  };

  const contact = async (l: Listing) => {
    if (!me || contactingId) return;
    setContactingId(l.id);
    try {
      const conversationId = await getOrCreateConversation(me, l.owner_id);
      router.push(`/chat/${conversationId}`);
    } catch {
      // La conversation restera accessible depuis Messages si créée.
    } finally {
      setContactingId(null);
    }
  };

  const cycleRooms = () => {
    const idx = ROOMS_OPTIONS.indexOf(roomsMin);
    setRoomsMin(ROOMS_OPTIONS[(idx + 1) % ROOMS_OPTIONS.length]);
  };

  // ── Rendu ──

  const renderCard = ({ item }: { item: ScoredResult }) => {
    const l = item.listing;
    const photo = l.photos?.[0] ?? null;
    const places = occupancy(l);
    const isFav = favoriteIds.has(l.id);

    return (
      <Pressable onPress={() => router.push(`/annonce/${l.id}`)}>
        {({ pressed }) => (
          <View style={[styles.card, pressed && styles.cardPressed]}>
            <View style={styles.photoWrap}>
              {photo ? (
                <Image source={{ uri: photo }} style={styles.photo} contentFit="cover" />
              ) : (
                <LinearGradient colors={gradients.avatarFallback} style={styles.photo}>
                  <Text style={styles.noPhoto}>🏠</Text>
                </LinearGradient>
              )}
              {item.compat !== null ? (
                <View style={styles.compatBadge}>
                  <Text style={styles.compatBadgeText}>{item.compat.score}%</Text>
                </View>
              ) : null}
              {isBoosted(l) ? (
                <View style={styles.boostBadge}>
                  <Text style={styles.boostBadgeText}>⚡ Boost</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.cardBody}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {l.title || `Colocation à ${l.city}`}
              </Text>
              <Text style={styles.cardMeta} numberOfLines={1}>
                📍 {l.city}
                {l.surface ? ` · ${l.surface} m²` : ''}
                {l.rooms_available ? ` · ${l.rooms_available} ch.` : ''}
              </Text>
              <View style={styles.cardPriceRow}>
                <Text style={styles.cardPrice}>
                  {l.rent} €<Text style={styles.cardPriceUnit}> /mois</Text>
                </Text>
                <Text style={styles.cardPlaces}>
                  {places.current}/{places.total} places
                </Text>
              </View>
            </View>

            <View style={styles.cardFooter}>
              <Pressable
                onPress={() => toggleFavorite(l.id)}
                hitSlop={8}
                style={styles.favButton}
              >
                <Ionicons
                  name={isFav ? 'heart' : 'heart-outline'}
                  size={20}
                  color={isFav ? colors.mint : colors.textSecondary}
                />
                <Text style={[styles.favLabel, isFav && styles.favLabelActive]}>
                  {isFav ? 'Sauvegardée' : 'Sauvegarder'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => contact(l)}
                style={({ pressed: p }) => [styles.contactButton, p && styles.pressed]}
              >
                <Ionicons name="chatbubble-outline" size={16} color="#0A0A0A" />
                <Text style={styles.contactLabel}>
                  {contactingId === l.id ? '…' : 'Contacter'}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </Pressable>
    );
  };

  const header = (
    <View style={styles.filters}>
      {/* Pill 3 segments : ville / budget / chambres */}
      <View style={styles.mainPill}>
        <View style={styles.segment}>
          <Ionicons name="location-outline" size={16} color={colors.textSecondary} />
          <TextInput
            value={city}
            onChangeText={(t) => {
              setCity(t);
              setShowSuggestions(true);
            }}
            onFocus={() => setShowSuggestions(true)}
            placeholder="Ville"
            placeholderTextColor={colors.textMuted}
            style={styles.segmentInput}
            autoCapitalize="words"
          />
        </View>
        <View style={styles.segmentDivider} />
        <View style={styles.segment}>
          <Text style={styles.segmentPrefix}>€</Text>
          <TextInput
            value={budget}
            onChangeText={setBudget}
            placeholder="Budget"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            style={styles.segmentInput}
          />
        </View>
        <View style={styles.segmentDivider} />
        <Pressable style={styles.segment} onPress={cycleRooms}>
          <Ionicons name="bed-outline" size={16} color={colors.textSecondary} />
          <Text style={[styles.segmentValue, roomsMin > 0 && styles.segmentValueActive]}>
            {roomsMin > 0 ? `${roomsMin}+ ch.` : 'Chambres'}
          </Text>
        </Pressable>
      </View>

      {/* Dropdown autocomplete villes */}
      {showSuggestions && suggestions.length > 0 && city.trim().length >= 2 ? (
        <View style={styles.suggestions}>
          {suggestions.map((s) => (
            <Pressable
              key={s}
              onPress={() => {
                setCity(s);
                setShowSuggestions(false);
              }}
              style={({ pressed }) => [styles.suggestionRow, pressed && styles.pressed]}
            >
              <Ionicons name="location" size={14} color={colors.mint} />
              <Text style={styles.suggestionText}>{s}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Recherche libre */}
      <View style={[styles.searchBar, searchFocused && styles.searchBarFocused]}>
        <Ionicons name="search" size={18} color={colors.textSecondary} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Quartier, métro, lumineux, calme..."
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
          onFocus={() => {
            setShowSuggestions(false);
            setSearchFocused(true);
          }}
          onBlur={() => setSearchFocused(false)}
        />
        {q.length > 0 ? (
          <Pressable onPress={() => setQ('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>
      {debouncedQ.trim() ? (
        <Text style={styles.searchCount}>
          {results.length} annonce{results.length > 1 ? 's' : ''} pour «{' '}
          {debouncedQ.trim()} »
        </Text>
      ) : null}

      {/* Checkboxes critères (tri, pas d'exclusion) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.checksRow}
        keyboardShouldPersistTaps="handled"
      >
        <CheckBox
          label="Meublé"
          checked={checks.meuble}
          onToggle={() => setChecks((c) => ({ ...c, meuble: !c.meuble }))}
        />
        <CheckBox
          label="Disponible"
          checked={checks.dispo}
          onToggle={() => setChecks((c) => ({ ...c, dispo: !c.dispo }))}
        />
        <CheckBox
          label="Boost"
          checked={checks.boost}
          onToggle={() => setChecks((c) => ({ ...c, boost: !c.boost }))}
        />
        <CheckBox
          label="Compatibilité"
          checked={checks.compat}
          onToggle={() => setChecks((c) => ({ ...c, compat: !c.compat }))}
        />
        <CheckBox
          label="Animaux OK"
          checked={checks.animaux}
          onToggle={() => setChecks((c) => ({ ...c, animaux: !c.animaux }))}
        />
        <CheckBox
          label="Non-fumeur"
          checked={checks.nonFumeur}
          onToggle={() => setChecks((c) => ({ ...c, nonFumeur: !c.nonFumeur }))}
        />
      </ScrollView>

      {/* Personnes par chambre */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.checksRow}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.ppcLabel}>Pers. / chambre :</Text>
        <CheckBox label="1 seul" checked={ppc === 1} onToggle={() => setPpc(ppc === 1 ? 0 : 1)} />
        <CheckBox label="2 max" checked={ppc === 2} onToggle={() => setPpc(ppc === 2 ? 0 : 2)} />
        <CheckBox label="3+" checked={ppc === 3} onToggle={() => setPpc(ppc === 3 ? 0 : 3)} />
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {listings === null ? (
        <View style={styles.skeletons}>
          {header}
          <Skeleton height={220} />
          <Skeleton height={220} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>{error}</Text>
          <Button title="Réessayer" variant="ghost" onPress={load} style={styles.retry} />
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.listing.id}
          renderItem={renderCard}
          ListHeaderComponent={header}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.mint}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyEmoji}>🏠</Text>
              <Text style={styles.emptyTitle}>Aucune annonce</Text>
              <Text style={styles.emptyText}>
                Seuls la ville et le budget excluent des résultats — élargis-les.
              </Text>
              <Button
                title="Effacer les filtres"
                onPress={clearAll}
                style={styles.retry}
              />
            </View>
          }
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
  list: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  skeletons: {
    padding: spacing.md,
    gap: spacing.md,
  },
  skeleton: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
  },
  filters: {
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  // Pill principale 3 segments
  mainPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: 100,
    paddingHorizontal: spacing.md,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  segmentDivider: {
    width: 1,
    height: 22,
    backgroundColor: colors.cardBorder,
    marginHorizontal: spacing.sm,
  },
  segmentInput: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.text,
    padding: 0,
  },
  segmentPrefix: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textSecondary,
  },
  segmentValue: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textMuted,
  },
  segmentValueActive: {
    color: colors.mint,
  },
  // Autocomplete
  suggestions: {
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  suggestionText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.text,
  },
  // Recherche libre
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 48,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 100,
    paddingHorizontal: spacing.md,
  },
  searchBarFocused: {
    borderColor: colors.mint,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.text,
    padding: 0,
  },
  searchCount: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.mint,
    paddingHorizontal: spacing.xs,
  },
  // Checkboxes
  checksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  checkBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxChecked: {
    backgroundColor: colors.mint,
    borderColor: colors.mint,
  },
  checkLabel: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  checkLabelChecked: {
    color: colors.mint,
  },
  ppcLabel: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textMuted,
  },
  // Cards résultats
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  cardPressed: {
    opacity: 0.9,
  },
  photoWrap: {
    position: 'relative',
  },
  photo: {
    width: '100%',
    aspectRatio: 4 / 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noPhoto: {
    fontSize: 48,
  },
  compatBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(10,10,10,0.72)',
    borderWidth: 1.5,
    borderColor: colors.mint,
    borderRadius: 100,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  compatBadgeText: {
    fontFamily: fonts.bold,
    fontSize: 12,
    color: colors.mint,
  },
  boostBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(10,10,10,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    borderRadius: 100,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  boostBadgeText: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    color: colors.text,
  },
  cardBody: {
    padding: spacing.md,
    gap: 4,
  },
  cardTitle: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.text,
  },
  cardMeta: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  cardPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  cardPrice: {
    fontFamily: fonts.bold,
    fontSize: 18,
    color: colors.mint,
  },
  cardPriceUnit: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  cardPlaces: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textSecondary,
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
  favButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  favLabel: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  favLabelActive: {
    color: colors.mint,
  },
  contactButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.mint,
    borderRadius: 100,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  contactLabel: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: '#0A0A0A',
  },
  pressed: {
    opacity: 0.8,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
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
  retry: {
    alignSelf: 'stretch',
    marginTop: spacing.sm,
  },
});
