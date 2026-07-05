import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Avatar from '@/components/ui/Avatar';
import Badge from '@/components/ui/Badge';
import Card from '@/components/ui/Card';
import ProgressBar from '@/components/ui/ProgressBar';
import { useAuth } from '@/lib/auth';
import { dossierChecklist, dossierProgress, isDossierVerified } from '@/lib/dossier';
import { pickSquarePhoto } from '@/lib/photos';
import { supabase, uploadAvatar } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';

interface SectionLink {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  danger?: boolean;
}

export default function ProfilScreen() {
  const router = useRouter();
  const { session, profile, refreshProfile } = useAuth();
  const [uploading, setUploading] = useState(false);

  // Même barème que l'écran « Mon dossier » (5 items obligatoires ; le
  // justificatif optionnel n'entre pas dans le %, donc pas besoin des documents).
  const completeness = useMemo(() => {
    const items = dossierChecklist(profile, []).filter((i) => !i.optional);
    const ratio = dossierProgress(items);
    return { items, ratio, verified: isDossierVerified(profile, ratio) };
  }, [profile]);

  const changeAvatar = async () => {
    if (!session || uploading) return;
    const photo = await pickSquarePhoto();
    if (!photo?.base64) return;
    setUploading(true);
    try {
      await uploadAvatar(session.user.id, photo.base64);
      await refreshProfile();
    } catch (e) {
      Alert.alert(
        'Erreur',
        e instanceof Error ? e.message : "Impossible d'envoyer la photo. Réessaie."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Déconnexion', 'Tu veux vraiment te déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Se déconnecter',
        style: 'destructive',
        onPress: () => supabase.auth.signOut(),
      },
    ]);
  };

  const sections: SectionLink[] = [
    { icon: 'heart-outline', label: 'Mes favoris', onPress: () => router.push('/favoris') },
    { icon: 'gift-outline', label: 'Parrainage', onPress: () => router.push('/parrainage') },
    {
      icon: 'home-outline',
      label: profile?.role === 'loueur' ? 'Mes biens' : 'Ma maison',
      onPress: () => router.push('/ma-maison'),
    },
    {
      icon: 'settings-outline',
      label: 'Paramètres',
      onPress: () => router.push('/parametres'),
    },
    { icon: 'log-out-outline', label: 'Déconnexion', onPress: handleLogout, danger: true },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={changeAvatar} style={styles.avatarWrap}>
            <Avatar uri={profile?.avatar_url} name={profile?.first_name} size={96} />
            <View style={styles.avatarEdit}>
              <Ionicons name="camera" size={14} color="#0A0A0A" />
            </View>
          </Pressable>
          <Text style={styles.name}>
            {profile?.first_name ?? 'Toi'}
            {uploading ? ' (envoi…)' : ''}
          </Text>
          <View style={styles.badges}>
            {profile?.role === 'loueur' ? <Badge label="Mode Loueur" /> : null}
            {completeness.verified ? <Badge label="✓ Dossier vérifié" /> : null}
          </View>
          {profile?.city ? <Text style={styles.city}>📍 {profile.city}</Text> : null}
        </View>

        <Pressable onPress={() => router.push('/dossier')}>
          {({ pressed }) => (
            <Card style={[styles.completenessCard, pressed && styles.pressed]}>
              <View style={styles.completenessHeader}>
                <Text style={styles.completenessTitle}>Mon dossier</Text>
                <View style={styles.completenessRight}>
                  <Text style={styles.completenessValue}>
                    {Math.round(completeness.ratio * 100)}%
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                </View>
              </View>
              <ProgressBar progress={completeness.ratio} />
              {completeness.items
                .filter((c) => !c.done)
                .map((c) => (
                  <Text key={c.key} style={styles.missingItem}>
                    ○ {c.title}
                  </Text>
                ))}
            </Card>
          )}
        </Pressable>

        <Card style={styles.sectionsCard}>
          {sections.map((section, i) => (
            <Pressable
              key={section.label}
              onPress={section.onPress}
              style={({ pressed }) => [
                styles.sectionRow,
                i < sections.length - 1 && styles.sectionDivider,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name={section.icon}
                size={20}
                color={section.danger ? colors.danger : colors.textSecondary}
              />
              <Text style={[styles.sectionLabel, section.danger && styles.sectionDanger]}>
                {section.label}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))}
        </Card>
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
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatarEdit: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.bg,
  },
  name: {
    fontFamily: fonts.bold,
    fontSize: 24,
    color: colors.text,
    marginTop: spacing.sm,
  },
  city: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
  },
  completenessCard: {
    gap: spacing.sm,
  },
  badges: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  completenessHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  completenessRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  completenessTitle: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.text,
  },
  completenessValue: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.mint,
  },
  missingItem: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textMuted,
  },
  sectionsCard: {
    padding: 0,
    overflow: 'hidden',
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 16,
  },
  sectionDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  sectionLabel: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.text,
  },
  sectionDanger: {
    color: colors.danger,
  },
  pressed: {
    backgroundColor: colors.card,
  },
});
