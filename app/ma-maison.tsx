import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';
import type {
  Lease,
  Listing,
  MaintenanceRequest,
  MaintenanceStatus,
  RentPayment,
  RentPaymentStatus,
} from '@/types/database';

// Mêmes catégories que le site (declarer-probleme).
const CATEGORIES = [
  { id: 'plomberie', icon: '🚿', label: 'Plomberie' },
  { id: 'electricite', icon: '🔌', label: 'Électricité' },
  { id: 'chauffage', icon: '🌡️', label: 'Chauffage' },
  { id: 'serrurerie', icon: '🔐', label: 'Serrurerie' },
  { id: 'nuisibles', icon: '🐛', label: 'Nuisibles' },
  { id: 'autre', icon: '📦', label: 'Autre' },
] as const;

const MAINTENANCE_LABELS: Record<MaintenanceStatus, { label: string; color: string }> = {
  sent: { label: 'Ouvert', color: colors.danger },
  received: { label: 'Reçu', color: '#D97706' },
  in_progress: { label: 'En cours', color: '#D97706' },
  resolved: { label: 'Résolu', color: colors.mint },
};

const PAYMENT_LABELS: Record<RentPaymentStatus, { label: string; color: string }> = {
  paid: { label: 'Payé', color: colors.mint },
  pending: { label: 'En attente', color: '#D97706' },
  late: { label: 'En retard', color: colors.danger },
};

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function MaMaisonScreen() {
  const { profile } = useAuth();
  const isLoueur = profile?.role === 'loueur';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title={isLoueur ? 'Mes biens' : 'Ma maison'} />
      {isLoueur ? <LoueurView /> : <LocataireView />}
    </SafeAreaView>
  );
}

/* ─────────────────────────── Mode locataire ─────────────────────────── */

function LocataireView() {
  const { session } = useAuth();
  const [loading, setLoading] = useState(true);
  const [lease, setLease] = useState<Lease | null>(null);
  const [currentPayment, setCurrentPayment] = useState<RentPayment | null>(null);
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);

  const [category, setCategory] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true);

    const { data: leaseData } = await supabase
      .from('leases')
      .select('*')
      .eq('tenant_id', session.user.id)
      .eq('status', 'active')
      .limit(1)
      .maybeSingle();
    const activeLease = (leaseData as Lease | null) ?? null;
    setLease(activeLease);

    if (activeLease) {
      const currentMonth = new Date().toISOString().slice(0, 7);
      const [{ data: payments }, { data: reqs }] = await Promise.all([
        supabase
          .from('rent_payments')
          .select('*')
          .eq('lease_id', activeLease.id)
          .order('month', { ascending: false })
          .limit(4),
        supabase
          .from('maintenance_requests')
          .select('*')
          .eq('lease_id', activeLease.id)
          .order('created_at', { ascending: false })
          .limit(10),
      ]);
      setCurrentPayment(
        ((payments ?? []) as RentPayment[]).find((p) => p.month?.startsWith(currentMonth)) ??
          null
      );
      setRequests((reqs ?? []) as MaintenanceRequest[]);
    }
    setLoading(false);
  }, [session]);

  useEffect(() => {
    load();
  }, [load]);

  const submitRequest = async () => {
    if (!category || !title.trim() || !description.trim() || submitting) return;
    setSubmitting(true);
    setFormError(null);
    setSent(false);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error('Session expirée, reconnecte-toi.');
      // L'API du site retrouve le bail, insère la demande et prévient le
      // bailleur par email.
      const res = await fetch('https://isaly.fr/api/maintenance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ category, title: title.trim(), description: description.trim() }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(json?.error ?? `Envoi impossible (erreur ${res.status}).`);
      }
      setCategory(null);
      setTitle('');
      setDescription('');
      setSent(true);
      await load();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Une erreur est survenue. Réessaie.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.mint} size="large" />
      </View>
    );
  }

  if (!lease) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyEmoji}>🏠</Text>
        <Text style={styles.emptyTitle}>Aucun bail actif</Text>
        <Text style={styles.emptyText}>
          Quand ton bail sera enregistré sur ISALY, tu retrouveras ici ton loyer, tes
          échéances et tes signalements.
        </Text>
      </View>
    );
  }

  const paymentInfo = currentPayment ? PAYMENT_LABELS[currentPayment.status] : null;
  const totalRent = (lease.monthly_rent ?? 0) + (lease.charges_amount ?? 0);

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.sectionTitle}>Mon bail</Text>
      <Card style={styles.card}>
        <Text style={styles.leaseAddress}>
          {lease.address ?? 'Adresse non renseignée'}
          {lease.city ? ` · ${lease.city}` : ''}
        </Text>
        <Text style={styles.leaseRent}>
          {totalRent} €<Text style={styles.leaseRentUnit}> /mois{lease.charges_amount ? ' cc' : ''}</Text>
        </Text>
        <View style={styles.rowBetween}>
          <Text style={styles.mutedText}>
            Échéance : {formatDate(currentPayment?.due_date ?? null)}
          </Text>
          {paymentInfo ? (
            <Text style={[styles.statusChip, { color: paymentInfo.color }]}>
              ● {paymentInfo.label}
            </Text>
          ) : (
            <Text style={styles.mutedText}>Aucun loyer ce mois-ci</Text>
          )}
        </View>
        <Text style={styles.mutedText}>
          Bail du {formatDate(lease.start_date)}
          {lease.end_date ? ` au ${formatDate(lease.end_date)}` : ''}
        </Text>
      </Card>

      <Text style={styles.sectionTitle}>Signaler un problème</Text>
      <Card style={styles.card}>
        <View style={styles.chipRow}>
          {CATEGORIES.map((cat) => (
            <Pressable
              key={cat.id}
              onPress={() => setCategory(category === cat.id ? null : cat.id)}
              style={[styles.chip, category === cat.id && styles.chipActive]}
            >
              <Text
                style={[styles.chipLabel, category === cat.id && styles.chipLabelActive]}
              >
                {cat.icon} {cat.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <Input
          placeholder="Objet (ex : fuite sous l'évier)"
          value={title}
          onChangeText={setTitle}
        />
        <Input
          placeholder="Décris le problème…"
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          style={styles.textArea}
        />
        {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
        {sent ? (
          <Text style={styles.sentText}>✓ Signalement envoyé, ton bailleur est prévenu.</Text>
        ) : null}
        <Button
          title="Envoyer le signalement"
          onPress={submitRequest}
          loading={submitting}
          disabled={!category || !title.trim() || !description.trim()}
        />
      </Card>

      {requests.length ? (
        <>
          <Text style={styles.sectionTitle}>Mes signalements</Text>
          <Card style={styles.listCard}>
            {requests.map((req, i) => {
              const status = MAINTENANCE_LABELS[req.status] ?? MAINTENANCE_LABELS.sent;
              const cat = CATEGORIES.find((c) => c.id === req.category);
              return (
                <View
                  key={req.id}
                  style={[styles.listRow, i < requests.length - 1 && styles.listDivider]}
                >
                  <Text style={styles.listIcon}>{cat?.icon ?? '📦'}</Text>
                  <View style={styles.listBody}>
                    <Text style={styles.listTitle} numberOfLines={1}>
                      {req.title}
                    </Text>
                    <Text style={styles.mutedText}>{formatDate(req.created_at)}</Text>
                  </View>
                  <Text style={[styles.statusChip, { color: status.color }]}>
                    ● {status.label}
                  </Text>
                </View>
              );
            })}
          </Card>
        </>
      ) : null}
    </ScrollView>
  );
}

/* ─────────────────────────── Mode loueur ─────────────────────────── */

function LoueurView() {
  const router = useRouter();
  const { session } = useAuth();
  const [listings, setListings] = useState<Listing[] | null>(null);

  const load = useCallback(async () => {
    if (!session) return;
    const { data } = await supabase
      .from('listings')
      .select('*')
      .eq('owner_id', session.user.id)
      .order('created_at', { ascending: false });
    setListings((data ?? []) as Listing[]);
  }, [session]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleActive = async (listing: Listing) => {
    // Optimistic : on inverse localement puis on persiste.
    setListings((prev) =>
      (prev ?? []).map((l) =>
        l.id === listing.id ? { ...l, is_active: !l.is_active } : l
      )
    );
    const { error } = await supabase
      .from('listings')
      .update({ is_active: !listing.is_active })
      .eq('id', listing.id);
    if (error) {
      setListings((prev) =>
        (prev ?? []).map((l) =>
          l.id === listing.id ? { ...l, is_active: listing.is_active } : l
        )
      );
    }
  };

  if (listings === null) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.mint} size="large" />
      </View>
    );
  }

  if (!listings.length) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyEmoji}>🏘️</Text>
        <Text style={styles.emptyTitle}>Aucun bien pour le moment</Text>
        <Text style={styles.emptyText}>
          Publie ta première annonce sur isaly.fr, elle apparaîtra ici.
        </Text>
      </View>
    );
  }

  const activeCount = listings.filter((l) => l.is_active).length;

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.statsRow}>
        <Card style={styles.statCard}>
          <Text style={styles.statValue}>{listings.length}</Text>
          <Text style={styles.statLabel}>
            bien{listings.length > 1 ? 's' : ''}
          </Text>
        </Card>
        <Card style={styles.statCard}>
          <Text style={[styles.statValue, { color: colors.mint }]}>{activeCount}</Text>
          <Text style={styles.statLabel}>en ligne</Text>
        </Card>
      </View>

      {listings.map((listing) => (
        <Card key={listing.id} style={styles.listingCard}>
          <Pressable
            style={styles.listingRow}
            onPress={() => router.push(`/annonce/${listing.id}`)}
          >
            {listing.photos?.[0] ? (
              <Image
                source={{ uri: listing.photos[0] }}
                style={styles.listingPhoto}
                contentFit="cover"
              />
            ) : (
              <View style={[styles.listingPhoto, styles.listingPhotoFallback]}>
                <Text style={styles.listingPhotoEmoji}>🏠</Text>
              </View>
            )}
            <View style={styles.listBody}>
              <Text style={styles.listTitle} numberOfLines={1}>
                {listing.title || `Colocation à ${listing.city}`}
              </Text>
              <Text style={styles.mutedText}>
                📍 {listing.city} · {listing.rent} €/mois
              </Text>
              <Badge
                label={listing.is_active ? 'En ligne' : 'Désactivée'}
                tone={listing.is_active ? 'mint' : 'muted'}
                style={styles.listingBadge}
              />
            </View>
            <Switch
              value={listing.is_active}
              onValueChange={() => toggleActive(listing)}
              trackColor={{ false: colors.cardBorder, true: colors.mintDark }}
              thumbColor={listing.is_active ? colors.mint : colors.textSecondary}
            />
          </Pressable>
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  sectionTitle: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: spacing.sm,
  },
  card: {
    gap: spacing.sm,
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leaseAddress: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.text,
  },
  leaseRent: {
    fontFamily: fonts.bold,
    fontSize: 26,
    color: colors.mint,
  },
  leaseRentUnit: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
  },
  mutedText: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  statusChip: {
    fontFamily: fonts.semibold,
    fontSize: 13,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.inputBg,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipActive: {
    borderColor: colors.mint,
    backgroundColor: colors.mintGlow,
  },
  chipLabel: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  chipLabelActive: {
    color: colors.mint,
  },
  textArea: {
    height: 110,
    paddingTop: spacing.md,
    textAlignVertical: 'top',
  },
  errorText: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.danger,
  },
  sentText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.mint,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
  },
  listDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  listIcon: {
    fontSize: 22,
  },
  listBody: {
    flex: 1,
    gap: 2,
  },
  listTitle: {
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.text,
  },
  emptyEmoji: {
    fontSize: 48,
  },
  emptyTitle: {
    fontFamily: fonts.semibold,
    fontSize: 18,
    color: colors.text,
    textAlign: 'center',
  },
  emptyText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontFamily: fonts.bold,
    fontSize: 24,
    color: colors.text,
  },
  statLabel: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  listingCard: {
    padding: 0,
    overflow: 'hidden',
  },
  listingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  listingPhoto: {
    width: 64,
    height: 64,
    borderRadius: 12,
  },
  listingPhotoFallback: {
    backgroundColor: colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listingPhotoEmoji: {
    fontSize: 28,
  },
  listingBadge: {
    marginTop: 4,
  },
});
