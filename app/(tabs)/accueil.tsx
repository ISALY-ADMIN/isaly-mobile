import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Avatar from '@/components/ui/Avatar';
import Badge from '@/components/ui/Badge';
import Card from '@/components/ui/Card';
import { useAuth } from '@/lib/auth';
import { fetchDashboard, type DashboardData } from '@/lib/dashboard';
import { colors, fonts, radius, spacing } from '@/lib/theme';

// ─── Skeleton (rectangle pulsant) ──────────────────────────────────────────────

function Skeleton({ height, style }: { height: number; style?: ViewStyle }) {
  const opacity = useSharedValue(0.4);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: 700 }), -1, true);
  }, [opacity]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[styles.skeleton, { height }, animated, style]} />;
}

// ─── Petites briques bento ─────────────────────────────────────────────────────

function StatCard({
  icon,
  title,
  value,
  hint,
  onPress,
  children,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  value?: string;
  hint?: string;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Pressable onPress={onPress} style={styles.gridItem}>
      {({ pressed }) => (
        <Card style={[styles.statCard, pressed && styles.pressed]}>
          <View style={styles.statTop}>
            <Ionicons name={icon} size={20} color={colors.mint} />
            <Ionicons name="chevron-forward" size={15} color={colors.textMuted} />
          </View>
          {value !== undefined ? <Text style={styles.statValue}>{value}</Text> : null}
          <Text style={styles.statTitle}>{title}</Text>
          {hint ? (
            <Text style={styles.statHint} numberOfLines={1}>
              {hint}
            </Text>
          ) : null}
          {children}
        </Card>
      )}
    </Pressable>
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "à l'instant";
  if (mins < 60) return `il y a ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `il y a ${hours} h`;
  return `il y a ${Math.floor(hours / 24)} j`;
}

// ─── Écran ─────────────────────────────────────────────────────────────────────

/** Accueil bento — miroir du dashboard-home d'isaly.fr, deux modes. */
export default function AccueilScreen() {
  const router = useRouter();
  const { profile } = useAuth();

  const [data, setData] = useState<DashboardData | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!profile) return;
    try {
      setData(await fetchDashboard(profile));
    } catch {
      // Silencieux : le pull-to-refresh permet de réessayer.
    }
  }, [profile]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const today = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const isLoueur = data?.mode === 'loueur';
  // Extrait pour le narrowing TS dans les closures JSX (Pressable children).
  const lease = data?.lease ?? null;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.mint} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.hello}>
              Bonjour {data?.profile.firstName || profile?.first_name || ''} 👋
            </Text>
            <Text style={styles.date}>{today}</Text>
          </View>
          {isLoueur ? <Badge label="Mode Loueur" /> : null}
        </View>

        {data === null ? (
          <View style={styles.skeletons}>
            <Skeleton height={120} />
            <View style={styles.row}>
              <Skeleton height={110} style={styles.rowSkeleton} />
              <Skeleton height={110} style={styles.rowSkeleton} />
            </View>
            <Skeleton height={90} />
            <View style={styles.row}>
              <Skeleton height={110} style={styles.rowSkeleton} />
              <Skeleton height={110} style={styles.rowSkeleton} />
            </View>
          </View>
        ) : isLoueur ? (
          <>
            {/* ── LOUEUR ── */}
            {/* Annonces actives */}
            <Pressable onPress={() => router.push('/(tabs)/mes-annonces')}>
              {({ pressed }) => (
                <Card style={[styles.bigCard, pressed && styles.pressed]}>
                  <View style={styles.bigTop}>
                    <Text style={styles.bigTitle}>Mes annonces</Text>
                    <Text style={styles.bigCount}>
                      {data.listings?.items.filter((l) => l.isActive).length ?? 0} active
                      {(data.listings?.items.filter((l) => l.isActive).length ?? 0) > 1 ? 's' : ''}
                    </Text>
                  </View>
                  {(data.listings?.items ?? []).length === 0 ? (
                    <Text style={styles.emptyLine}>
                      Aucune annonce — publie ta première annonce 🏠
                    </Text>
                  ) : (
                    (data.listings?.items ?? []).slice(0, 3).map((l) => (
                      <View key={l.id} style={styles.listingRow}>
                        <View style={[styles.dot, !l.isActive && styles.dotOff]} />
                        <Text style={styles.listingTitle} numberOfLines={1}>
                          {l.title}
                        </Text>
                        <Text style={styles.listingMeta}>
                          {l.current}/{l.total} places
                        </Text>
                      </View>
                    ))
                  )}
                </Card>
              )}
            </Pressable>

            <View style={styles.row}>
              <StatCard
                icon="people-outline"
                title="Candidatures reçues"
                value={String(data.likesReceived?.count ?? 0)}
                onPress={() => router.push('/(tabs)/candidats')}
              />
              <StatCard
                icon="chatbubble-outline"
                title="Messages non lus"
                value={String(data.unread.count)}
                hint={data.unread.preview ?? undefined}
                onPress={() => router.push('/(tabs)/messages')}
              />
            </View>

            {/* Performance 7 jours */}
            <Card style={styles.perfCard}>
              <Text style={styles.cardLabel}>Likes reçus — 7 derniers jours</Text>
              <View style={styles.bars}>
                {(data.performance?.days ?? []).map((d, i) => {
                  const max = Math.max(1, ...(data.performance?.days ?? []).map((x) => x.likes));
                  return (
                    <View key={i} style={styles.barCol}>
                      <View style={styles.barTrack}>
                        <View
                          style={[
                            styles.barFill,
                            { height: `${Math.max(6, (d.likes / max) * 100)}%` },
                            d.likes === 0 && styles.barEmpty,
                          ]}
                        />
                      </View>
                      <Text style={styles.barLabel}>{d.label}</Text>
                    </View>
                  );
                })}
              </View>
            </Card>

            <View style={styles.row}>
              <StatCard
                icon="rocket-outline"
                title="Boost"
                value={
                  data.boost && data.boost.tier !== 'standard'
                    ? data.boost.tier === 'priority'
                      ? 'Priority'
                      : 'Featured'
                    : 'Standard'
                }
                hint={
                  data.boost && data.boost.tier !== 'standard'
                    ? 'Boost actif 🚀'
                    : 'Booste depuis isaly.fr'
                }
                onPress={() => router.push('/(tabs)/mes-annonces')}
              />
              <StatCard
                icon="star-outline"
                title="Avis reçus"
                value={
                  data.reviews && data.reviews.count > 0
                    ? `${data.reviews.average ?? '—'} ★`
                    : '—'
                }
                hint={
                  data.reviews && data.reviews.count > 0
                    ? `${data.reviews.count} avis`
                    : 'Pas encore d’avis'
                }
                onPress={() => router.push('/(tabs)/profil')}
              />
            </View>
          </>
        ) : (
          <>
            {/* ── LOCATAIRE ── */}
            {/* Swipe CTA */}
            <Pressable onPress={() => router.push('/(tabs)/swipe')}>
              {({ pressed }) => (
                <Card style={[styles.bigCard, pressed && styles.pressed]}>
                  <View style={styles.bigTop}>
                    <Text style={styles.bigTitle}>Continuer à swiper</Text>
                    <Ionicons name="arrow-forward" size={18} color={colors.mint} />
                  </View>
                  <Text style={styles.bigValue}>
                    {data.swipe?.newListings ?? 0}{' '}
                    <Text style={styles.bigValueUnit}>
                      annonce{(data.swipe?.newListings ?? 0) > 1 ? 's' : ''} à découvrir
                    </Text>
                  </Text>
                  {(data.swipe?.preview ?? []).length > 0 ? (
                    <View style={styles.previewRow}>
                      {(data.swipe?.preview ?? []).map((p) =>
                        p.photo ? (
                          <Image
                            key={p.id}
                            source={{ uri: p.photo }}
                            style={styles.previewPhoto}
                            contentFit="cover"
                          />
                        ) : (
                          <View key={p.id} style={[styles.previewPhoto, styles.previewFallback]}>
                            <Text>🏠</Text>
                          </View>
                        )
                      )}
                    </View>
                  ) : null}
                </Card>
              )}
            </Pressable>

            <View style={styles.row}>
              <StatCard
                icon="flame-outline"
                title="Matchs"
                value={String(data.matches.count)}
                onPress={() => router.push('/(tabs)/messages')}
              >
                {data.matches.latest.length > 0 ? (
                  <View style={styles.avatarsRow}>
                    {data.matches.latest.map((m, i) => (
                      <View key={i} style={[styles.avatarWrap, { marginLeft: i === 0 ? 0 : -10 }]}>
                        <Avatar uri={m.avatarUrl} name={m.name} size={28} />
                      </View>
                    ))}
                  </View>
                ) : null}
              </StatCard>
              <StatCard
                icon="chatbubble-outline"
                title="Messages non lus"
                value={String(data.unread.count)}
                hint={data.unread.preview ?? undefined}
                onPress={() => router.push('/(tabs)/messages')}
              />
            </View>

            {/* Bail */}
            {lease ? (
              <Pressable onPress={() => router.push('/ma-maison')}>
                {({ pressed }) => (
                  <Card style={[styles.leaseCard, pressed && styles.pressed]}>
                    <View style={styles.leaseLeft}>
                      <Text style={styles.cardLabel}>Mon bail</Text>
                      <Text style={styles.leaseRent}>{lease.monthlyRent} € /mois</Text>
                      <Text style={styles.leaseDue}>
                        {lease.nextDue
                          ? `Prochaine échéance : ${new Date(lease.nextDue).toLocaleDateString(
                              'fr-FR',
                              { month: 'long', year: 'numeric' }
                            )}`
                          : 'Aucune échéance en attente'}
                      </Text>
                    </View>
                    <Badge
                      label={
                        lease.paymentStatus === 'paid'
                          ? '✓ À jour'
                          : lease.paymentStatus === 'late'
                            ? 'En retard'
                            : 'À payer'
                      }
                      tone={lease.paymentStatus === 'paid' ? 'mint' : 'muted'}
                    />
                  </Card>
                )}
              </Pressable>
            ) : (
              <Pressable onPress={() => router.push('/(tabs)/swipe')}>
                {({ pressed }) => (
                  <Card style={[styles.leaseCard, pressed && styles.pressed]}>
                    <View style={styles.leaseLeft}>
                      <Text style={styles.cardLabel}>Mon bail</Text>
                      <Text style={styles.leaseEmpty}>
                        Pas encore de coloc — trouve la tienne ✨
                      </Text>
                    </View>
                    <Ionicons name="arrow-forward" size={18} color={colors.mint} />
                  </Card>
                )}
              </Pressable>
            )}

            <View style={styles.row}>
              <StatCard
                icon="heart-outline"
                title="Favoris"
                value={String(data.favorites?.count ?? 0)}
                onPress={() => router.push('/favoris')}
              >
                {(data.favorites?.photos ?? []).length > 0 ? (
                  <View style={styles.avatarsRow}>
                    {(data.favorites?.photos ?? []).map((p, i) => (
                      <Image key={i} source={{ uri: p }} style={styles.favPhoto} contentFit="cover" />
                    ))}
                  </View>
                ) : null}
              </StatCard>
              <StatCard
                icon="gift-outline"
                title="Parrainage"
                value={data.profile.referralCode || '—'}
                hint={`${data.profile.referralCount} filleul${data.profile.referralCount > 1 ? 's' : ''}`}
                onPress={() => router.push('/parrainage')}
              />
            </View>
          </>
        )}

        {/* Activité récente (les deux modes) */}
        {data !== null ? (
          <View style={styles.activity}>
            <Text style={styles.sectionTitle}>Activité récente</Text>
            {data.notifications.length === 0 ? (
              <Card>
                <Text style={styles.emptyLine}>Rien de neuf pour le moment 😌</Text>
              </Card>
            ) : (
              <Card style={styles.activityCard}>
                {data.notifications.map((n, i) => (
                  <View
                    key={i}
                    style={[styles.notifRow, i < data.notifications.length - 1 && styles.notifDivider]}
                  >
                    <View style={styles.notifDot} />
                    <View style={styles.notifBody}>
                      <Text style={styles.notifTitle} numberOfLines={1}>
                        {n.title}
                      </Text>
                      {n.body ? (
                        <Text style={styles.notifText} numberOfLines={1}>
                          {n.body}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={styles.notifTime}>{timeAgo(n.createdAt)}</Text>
                  </View>
                ))}
              </Card>
            )}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
  },
  headerText: {
    gap: 2,
  },
  hello: {
    fontFamily: fonts.bold,
    fontSize: 24,
    color: colors.text,
  },
  date: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
    textTransform: 'capitalize',
  },
  skeletons: {
    gap: spacing.md,
  },
  skeleton: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  rowSkeleton: {
    flex: 1,
  },
  gridItem: {
    flex: 1,
  },
  statCard: {
    gap: 4,
    minHeight: 110,
  },
  statTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  statValue: {
    fontFamily: fonts.bold,
    fontSize: 24,
    color: colors.text,
  },
  statTitle: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  statHint: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
  bigCard: {
    gap: spacing.sm,
  },
  bigTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bigTitle: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.text,
  },
  bigCount: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.mint,
  },
  bigValue: {
    fontFamily: fonts.bold,
    fontSize: 28,
    color: colors.mint,
  },
  bigValueUnit: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
  },
  previewRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  previewPhoto: {
    flex: 1,
    height: 64,
    borderRadius: 10,
  },
  previewFallback: {
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.mint,
  },
  dotOff: {
    backgroundColor: colors.textMuted,
  },
  listingTitle: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.text,
  },
  listingMeta: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textSecondary,
  },
  emptyLine: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
  },
  cardLabel: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  perfCard: {
    gap: spacing.sm,
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 72,
    gap: spacing.xs,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    height: '100%',
  },
  barTrack: {
    flex: 1,
    width: 14,
    justifyContent: 'flex-end',
  },
  barFill: {
    width: '100%',
    borderRadius: 4,
    backgroundColor: colors.mint,
  },
  barEmpty: {
    backgroundColor: colors.cardBorder,
  },
  barLabel: {
    fontFamily: fonts.regular,
    fontSize: 10,
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  leaseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  leaseLeft: {
    flex: 1,
    gap: 2,
  },
  leaseRent: {
    fontFamily: fonts.bold,
    fontSize: 20,
    color: colors.text,
  },
  leaseDue: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textSecondary,
  },
  leaseEmpty: {
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.text,
  },
  avatarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  avatarWrap: {
    borderWidth: 2,
    borderColor: colors.bg,
    borderRadius: 16,
  },
  favPhoto: {
    width: 32,
    height: 32,
    borderRadius: 8,
    marginRight: 6,
  },
  activity: {
    gap: spacing.sm,
  },
  sectionTitle: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
    paddingHorizontal: spacing.xs,
  },
  activityCard: {
    padding: 0,
    overflow: 'hidden',
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  notifDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  notifDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.mint,
  },
  notifBody: {
    flex: 1,
    gap: 1,
  },
  notifTitle: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.text,
  },
  notifText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textSecondary,
  },
  notifTime: {
    fontFamily: fonts.regular,
    fontSize: 11,
    color: colors.textMuted,
  },
  pressed: {
    opacity: 0.85,
  },
});
