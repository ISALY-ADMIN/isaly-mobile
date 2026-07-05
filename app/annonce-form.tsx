import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { useAuth } from '@/lib/auth';
import { pickListingPhotos, type PickedPhoto } from '@/lib/photos';
import { supabase } from '@/lib/supabase';
import { colors, fonts, radius, spacing } from '@/lib/theme';

/** Photo d'annonce : soit une URL déjà en ligne (édition), soit un nouveau pick. */
type FormPhoto = { url: string } | { picked: PickedPhoto };

const MAX_PHOTOS = 6;

/** Upload des nouvelles photos vers le bucket public « listings » (comme le web). */
async function uploadListingPhotos(photos: FormPhoto[]): Promise<string[]> {
  const urls: string[] = [];
  for (const photo of photos) {
    if ('url' in photo) {
      urls.push(photo.url);
      continue;
    }
    if (!photo.picked.base64) continue;
    const path = `listings/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
    const { error } = await supabase.storage
      .from('listings')
      .upload(path, decode(photo.picked.base64), {
        contentType: 'image/jpeg',
        cacheControl: '3600',
      });
    if (error) throw new Error(`Envoi d'une photo impossible : ${error.message}`);
    const { data } = supabase.storage.from('listings').getPublicUrl(path);
    urls.push(data.publicUrl);
  }
  return urls;
}

export default function AnnonceFormScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { session } = useAuth();
  const isEditing = !!id;

  const [photos, setPhotos] = useState<FormPhoto[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('');
  const [rent, setRent] = useState('');
  const [surface, setSurface] = useState('');
  const [rooms, setRooms] = useState('1');
  const [occupants, setOccupants] = useState('1');
  const [capacity, setCapacity] = useState('');
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);

  // Mode édition : préremplit le formulaire depuis l'annonce existante.
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase.from('listings').select('*').eq('id', id).maybeSingle();
      if (cancelled || !data) {
        setLoading(false);
        return;
      }
      setTitle(data.title ?? '');
      setDescription(data.description ?? '');
      setCity(data.city ?? '');
      setRent(data.rent != null ? String(data.rent) : '');
      setSurface(data.surface != null ? String(data.surface) : '');
      setRooms(data.rooms_available != null ? String(data.rooms_available) : '1');
      setOccupants(data.occupants_current != null ? String(data.occupants_current) : '1');
      setCapacity(data.capacity_total != null ? String(data.capacity_total) : '');
      setPhotos(((data.photos as string[] | null) ?? []).map((url) => ({ url })));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const addPhotos = async () => {
    const picked = await pickListingPhotos();
    if (picked.length === 0) return;
    setPhotos((prev) =>
      [...prev, ...picked.map((p) => ({ picked: p }))].slice(0, MAX_PHOTOS)
    );
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const submit = async () => {
    if (!session || saving) return;
    if (!city.trim() || !rent.trim()) {
      Alert.alert('Champs manquants', 'La ville et le loyer sont obligatoires.');
      return;
    }
    setSaving(true);
    try {
      const photoUrls = await uploadListingPhotos(photos);
      const payload = {
        title: title.trim() || `Colocation à ${city.trim()}`,
        description: description.trim(),
        city: city.trim(),
        rent: Number(rent) || 0,
        surface: Number(surface) || 0,
        rooms_available: Number(rooms) || 1,
        occupants_current: Number(occupants) || 1,
        capacity_total: Number(capacity) || null,
        photos: photoUrls,
      };

      if (isEditing) {
        const { error } = await supabase
          .from('listings')
          .update(payload)
          .eq('id', id)
          .eq('owner_id', session.user.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from('listings').insert({
          ...payload,
          owner_id: session.user.id,
          is_active: true,
        });
        if (error) throw new Error(error.message);
      }
      router.back();
    } catch (e) {
      Alert.alert(
        'Erreur',
        e instanceof Error ? e.message : "Impossible d'enregistrer l'annonce. Réessaie."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <ScreenHeader title={isEditing ? "Modifier l'annonce" : 'Nouvelle annonce'} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Photos */}
          <Text style={styles.sectionTitle}>Photos ({photos.length}/{MAX_PHOTOS})</Text>
          <View style={styles.photosRow}>
            {photos.map((photo, i) => (
              <View key={i} style={styles.photoWrap}>
                <Image
                  source={{ uri: 'url' in photo ? photo.url : photo.picked.uri }}
                  style={styles.photo}
                  contentFit="cover"
                />
                <Pressable style={styles.photoRemove} onPress={() => removePhoto(i)} hitSlop={8}>
                  <Ionicons name="close" size={14} color="#fff" />
                </Pressable>
              </View>
            ))}
            {photos.length < MAX_PHOTOS ? (
              <Pressable style={styles.photoAdd} onPress={addPhotos}>
                <Ionicons name="add" size={26} color={colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>

          <Input
            label="Titre"
            value={title}
            onChangeText={setTitle}
            placeholder="Chambre lumineuse dans coloc sympa"
          />
          <Input
            label="Description"
            value={description}
            onChangeText={setDescription}
            placeholder="Décris le logement, l'ambiance, les colocs…"
            multiline
            numberOfLines={4}
            style={styles.descriptionInput}
          />
          <Input label="Ville *" value={city} onChangeText={setCity} placeholder="Lyon" />

          <View style={styles.row}>
            <Input
              label="Loyer (€ / mois) *"
              value={rent}
              onChangeText={setRent}
              placeholder="550"
              keyboardType="number-pad"
              containerStyle={styles.rowItem}
            />
            <Input
              label="Surface (m²)"
              value={surface}
              onChangeText={setSurface}
              placeholder="85"
              keyboardType="number-pad"
              containerStyle={styles.rowItem}
            />
          </View>

          <View style={styles.row}>
            <Input
              label="Chambres dispo"
              value={rooms}
              onChangeText={setRooms}
              placeholder="1"
              keyboardType="number-pad"
              containerStyle={styles.rowItem}
            />
            <Input
              label="Occupants actuels"
              value={occupants}
              onChangeText={setOccupants}
              placeholder="2"
              keyboardType="number-pad"
              containerStyle={styles.rowItem}
            />
            <Input
              label="Capacité totale"
              value={capacity}
              onChangeText={setCapacity}
              placeholder="4"
              keyboardType="number-pad"
              containerStyle={styles.rowItem}
            />
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Button
            title={
              loading
                ? 'Chargement…'
                : isEditing
                  ? 'Enregistrer les modifications'
                  : "Publier l'annonce"
            }
            onPress={submit}
            loading={saving}
            disabled={loading}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  sectionTitle: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textSecondary,
  },
  photosRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  photoWrap: {
    position: 'relative',
  },
  photo: {
    width: 84,
    height: 84,
    borderRadius: radius.input,
  },
  photoRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoAdd: {
    width: 84,
    height: 84,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderStyle: 'dashed',
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  descriptionInput: {
    height: 110,
    paddingTop: spacing.sm,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  rowItem: {
    flex: 1,
  },
  footer: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
  },
});
