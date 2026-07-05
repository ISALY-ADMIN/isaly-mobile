import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import Button from '@/components/ui/Button';
import { useAuth } from '@/lib/auth';
import { hasCompletedTest } from '@/lib/matching';
import { pickSquarePhoto } from '@/lib/photos';
import { saveProfile, uploadAvatar } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';

export default function Step5Photo() {
  const router = useRouter();
  const { session, profile, refreshProfile } = useAuth();

  // Fin d'onboarding : direction le test de compatibilité s'il n'est pas fait
  // (structure 5 dimensions), sinon l'accueil.
  const nextRoute = hasCompletedTest(profile?.matching_data)
    ? '/(tabs)/accueil'
    : '/questionnaire';
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickImage = async () => {
    setError(null);
    const photo = await pickSquarePhoto();
    if (photo) {
      setPhotoUri(photo.uri);
      setPhotoBase64(photo.base64);
    }
  };

  // Le site web se base sur ce flag pour ne pas redemander l'onboarding.
  const markCompleted = async () => {
    if (!session) return;
    const saveError = await saveProfile(session.user.id, { onboarding_completed: true });
    if (saveError) console.warn('[ISALY] onboarding_completed non enregistré :', saveError);
  };

  const finish = async () => {
    if (!session) return;
    setError(null);
    setSaving(true);
    try {
      if (photoBase64) {
        await uploadAvatar(session.user.id, photoBase64);
      }
      await markCompleted();
      await refreshProfile();
      router.replace(nextRoute);
    } catch (e) {
      console.error("[ISALY] Upload avatar échoué :", e);
      setError(
        e instanceof Error
          ? e.message
          : "Impossible d'envoyer la photo. Tu pourras réessayer depuis ton profil."
      );
      setSaving(false);
    }
  };

  const skip = async () => {
    await markCompleted();
    await refreshProfile();
    router.replace(nextRoute);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Ta photo de profil</Text>
      <Text style={styles.subtitle}>
        Les profils avec photo reçoivent 3× plus de matchs.
      </Text>

      <View style={styles.pickerZone}>
        <Pressable onPress={pickImage} style={styles.pickerCircle}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.photo} contentFit="cover" />
          ) : (
            <View style={styles.placeholder}>
              <Ionicons name="camera" size={40} color={colors.mint} />
              <Text style={styles.placeholderText}>Choisir une photo</Text>
            </View>
          )}
        </Pressable>
        {photoUri ? (
          <Pressable onPress={pickImage}>
            <Text style={styles.changeLink}>Changer de photo</Text>
          </Pressable>
        ) : null}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button
        title={photoUri ? 'Terminer' : 'Terminer sans photo'}
        onPress={photoUri ? finish : skip}
        loading={saving}
      />
      {photoUri ? (
        <Button title="Passer cette étape" variant="ghost" onPress={skip} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 28,
    color: colors.text,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.textSecondary,
  },
  pickerZone: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  pickerCircle: {
    width: 200,
    height: 200,
    borderRadius: 100,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  placeholderText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textSecondary,
  },
  changeLink: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.mint,
  },
  error: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.danger,
  },
});
