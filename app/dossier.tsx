import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import ProgressRing from '@/components/ui/ProgressRing';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { useAuth } from '@/lib/auth';
import {
  BIO_MIN_LENGTH,
  dossierChecklist,
  dossierProgress,
  fetchUserDocuments,
  isDossierVerified,
  uploadUserDocument,
  type DossierItem,
} from '@/lib/dossier';
import { pickDocumentPhoto, pickSquarePhoto } from '@/lib/photos';
import { saveProfile, uploadAvatar } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';
import type { UserDocument, UserDocumentType } from '@/types/database';

const ITEM_ICONS: Record<DossierItem['key'], keyof typeof Ionicons.glyphMap> = {
  photo: 'camera-outline',
  bio: 'create-outline',
  'ville-budget': 'location-outline',
  test: 'sparkles-outline',
  cni: 'id-card-outline',
  revenus: 'document-text-outline',
};

function encouragement(remaining: number): string {
  if (remaining === 0) return 'Ton dossier est prêt à être présenté 🎉';
  if (remaining === 1) return 'Plus qu’une étape !';
  return `Plus que ${remaining} étapes !`;
}

export default function DossierScreen() {
  const router = useRouter();
  const { session, profile, refreshProfile } = useAuth();
  const userId = session?.user.id;

  const [documents, setDocuments] = useState<UserDocument[]>([]);
  const [busyKey, setBusyKey] = useState<DossierItem['key'] | null>(null);
  const [editing, setEditing] = useState<DossierItem['key'] | null>(null);

  // Champs d'édition inline
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [city, setCity] = useState(profile?.city ?? '');
  const [budget, setBudget] = useState(profile?.budget_max ? String(profile.budget_max) : '');

  const loadDocuments = useCallback(async () => {
    if (!userId) return;
    setDocuments(await fetchUserDocuments(userId));
  }, [userId]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  // Resynchronise les champs quand le profil est rechargé (retour questionnaire…).
  useEffect(() => {
    setBio(profile?.bio ?? '');
    setCity(profile?.city ?? '');
    setBudget(profile?.budget_max ? String(profile.budget_max) : '');
  }, [profile]);

  const items = useMemo(() => dossierChecklist(profile, documents), [profile, documents]);
  const progress = dossierProgress(items);
  const remaining = items.filter((i) => !i.optional && !i.done).length;
  const verified = isDossierVerified(profile, progress);

  const changeAvatar = async () => {
    if (!userId || busyKey) return;
    const photo = await pickSquarePhoto();
    if (!photo?.base64) return;
    setBusyKey('photo');
    try {
      await uploadAvatar(userId, photo.base64);
      await refreshProfile();
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Envoi impossible. Réessaie.');
    } finally {
      setBusyKey(null);
    }
  };

  const saveBio = async () => {
    if (!userId || busyKey) return;
    if (bio.trim().length < BIO_MIN_LENGTH) {
      Alert.alert(
        'Bio trop courte',
        `Encore ${BIO_MIN_LENGTH - bio.trim().length} caractères pour compléter ta bio.`
      );
      return;
    }
    setBusyKey('bio');
    const error = await saveProfile(userId, { bio: bio.trim() });
    if (error) Alert.alert('Erreur', error);
    else {
      await refreshProfile();
      setEditing(null);
    }
    setBusyKey(null);
  };

  const saveCityBudget = async () => {
    if (!userId || busyKey) return;
    const budgetValue = parseInt(budget, 10);
    if (!city.trim() || !budgetValue || budgetValue <= 0) {
      Alert.alert('Champs incomplets', 'Renseigne ta ville et un budget valide.');
      return;
    }
    setBusyKey('ville-budget');
    const error = await saveProfile(userId, { city: city.trim(), budget_max: budgetValue });
    if (error) Alert.alert('Erreur', error);
    else {
      await refreshProfile();
      setEditing(null);
    }
    setBusyKey(null);
  };

  const uploadDocument = async (key: DossierItem['key'], type: UserDocumentType) => {
    if (!userId || busyKey) return;
    const photo = await pickDocumentPhoto();
    if (!photo?.base64) return;
    setBusyKey(key);
    try {
      await uploadUserDocument(userId, type, photo.base64);
      await Promise.all([refreshProfile(), loadDocuments()]);
      Alert.alert(
        'Document envoyé',
        type === 'identity'
          ? 'Ta pièce d’identité a été transmise : ton profil passe en niveau vérifié.'
          : 'Ton justificatif a été ajouté à ton dossier.'
      );
    } catch (e) {
      Alert.alert('Erreur', e instanceof Error ? e.message : 'Envoi impossible. Réessaie.');
    } finally {
      setBusyKey(null);
    }
  };

  const onItemPress = (item: DossierItem) => {
    switch (item.key) {
      case 'photo':
        changeAvatar();
        break;
      case 'bio':
      case 'ville-budget':
        setEditing((prev) => (prev === item.key ? null : item.key));
        break;
      case 'test':
        router.push('/questionnaire');
        break;
      case 'cni':
        if (!item.done) uploadDocument('cni', 'identity');
        break;
      case 'revenus':
        if (!item.done) uploadDocument('revenus', 'income');
        break;
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="Mon dossier" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.ringWrap}>
          <ProgressRing progress={progress} label="complété" />
          <Text style={styles.ringTitle}>
            Ton dossier est complet à {Math.round(progress * 100)}%
          </Text>
          <Text style={styles.ringSubtitle}>{encouragement(remaining)}</Text>
          {verified ? <Badge label="✓ Dossier vérifié" /> : null}
        </View>

        {items.map((item) => {
          const busy = busyKey === item.key;
          const expanded = editing === item.key;
          return (
            <View key={item.key}>
              <Pressable onPress={() => onItemPress(item)} disabled={busy}>
                {({ pressed }) => (
                  <Card
                    style={[
                      styles.itemCard,
                      item.done && styles.itemDone,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.itemIcon, item.done && styles.itemIconDone]}>
                      <Ionicons
                        name={item.done ? 'checkmark' : ITEM_ICONS[item.key]}
                        size={20}
                        color={item.done ? '#0A0A0A' : colors.textSecondary}
                      />
                    </View>
                    <View style={styles.itemBody}>
                      <View style={styles.itemTitleRow}>
                        <Text style={styles.itemTitle}>{item.title}</Text>
                        {item.optional && !item.done ? (
                          <Badge label="Recommandé" tone="muted" />
                        ) : null}
                      </View>
                      <Text style={styles.itemSubtitle}>
                        {busy
                          ? 'Envoi en cours…'
                          : item.done
                            ? item.key === 'test'
                              ? 'Fait ✓ · Refaire mon test'
                              : 'Fait ✓'
                            : item.subtitle}
                      </Text>
                    </View>
                    <Ionicons
                      name={expanded ? 'chevron-down' : 'chevron-forward'}
                      size={18}
                      color={colors.textMuted}
                    />
                  </Card>
                )}
              </Pressable>

              {expanded && item.key === 'bio' ? (
                <Card style={styles.editCard}>
                  <Input
                    label={`Bio (${bio.trim().length}/${BIO_MIN_LENGTH} caractères min)`}
                    value={bio}
                    onChangeText={setBio}
                    placeholder="Parle de toi, de ton rythme de vie, de ce que tu cherches…"
                    multiline
                    numberOfLines={4}
                    style={styles.bioInput}
                  />
                  <Button title="Enregistrer" onPress={saveBio} loading={busy} />
                </Card>
              ) : null}

              {expanded && item.key === 'ville-budget' ? (
                <Card style={styles.editCard}>
                  <Input
                    label="Ville recherchée"
                    value={city}
                    onChangeText={setCity}
                    placeholder="Paris, Lyon, Bordeaux…"
                  />
                  <Input
                    label="Budget max (€ / mois)"
                    value={budget}
                    onChangeText={setBudget}
                    placeholder="650"
                    keyboardType="number-pad"
                  />
                  <Button title="Enregistrer" onPress={saveCityBudget} loading={busy} />
                </Card>
              ) : null}
            </View>
          );
        })}

        <Text style={styles.hint}>
          Tes documents sont stockés de façon privée et ne sont visibles que par
          l'équipe ISALY pour la vérification.
        </Text>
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
    gap: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  ringWrap: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  ringTitle: {
    fontFamily: fonts.semibold,
    fontSize: 17,
    color: colors.text,
    marginTop: spacing.xs,
  },
  ringSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  itemDone: {
    opacity: 0.55,
  },
  itemIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemIconDone: {
    backgroundColor: colors.mint,
    borderColor: colors.mint,
  },
  itemBody: {
    flex: 1,
    gap: 2,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  itemTitle: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.text,
  },
  itemSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  editCard: {
    marginTop: spacing.xs,
    gap: spacing.md,
  },
  bioInput: {
    height: 110,
    paddingTop: spacing.sm,
    textAlignVertical: 'top',
  },
  pressed: {
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  hint: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.md,
  },
});
