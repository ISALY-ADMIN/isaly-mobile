import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

export interface PickedPhoto {
  uri: string;
  base64: string | null;
}

/**
 * Ouvre la galerie pour choisir une photo carrée (avatar).
 * Demande la permission d'accès à la galerie si nécessaire (Android < 13
 * notamment ; le picker système iOS/Android 13+ n'en a pas besoin mais la
 * demande est sans effet dans ce cas).
 * Renvoie null si l'utilisateur annule ou refuse la permission.
 */
export async function pickSquarePhoto(): Promise<PickedPhoto | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted && !permission.canAskAgain) {
    Alert.alert(
      'Accès refusé',
      "Autorise l'accès à tes photos pour ISALY dans les réglages de ton téléphone."
    );
    return null;
  }
  if (!permission.granted) return null;

  // SDK 54 : MediaTypeOptions est déprécié, on passe un tableau de MediaType.
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.8,
    base64: true,
  });
  if (result.canceled || !result.assets[0]) return null;
  return { uri: result.assets[0].uri, base64: result.assets[0].base64 ?? null };
}

/**
 * Ouvre la galerie pour choisir une photo de document (CNI, justificatif) :
 * pas de recadrage forcé pour garder le document lisible en entier.
 */
export async function pickDocumentPhoto(): Promise<PickedPhoto | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted && !permission.canAskAgain) {
    Alert.alert(
      'Accès refusé',
      "Autorise l'accès à tes photos pour ISALY dans les réglages de ton téléphone."
    );
    return null;
  }
  if (!permission.granted) return null;

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.8,
    base64: true,
  });
  if (result.canceled || !result.assets[0]) return null;
  return { uri: result.assets[0].uri, base64: result.assets[0].base64 ?? null };
}

/** Sélection multiple pour les photos d'annonce (max 6). */
export async function pickListingPhotos(): Promise<PickedPhoto[]> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted && !permission.canAskAgain) {
    Alert.alert(
      'Accès refusé',
      "Autorise l'accès à tes photos pour ISALY dans les réglages de ton téléphone."
    );
    return [];
  }
  if (!permission.granted) return [];

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: 6,
    quality: 0.7,
    base64: true,
  });
  if (result.canceled) return [];
  return result.assets.map((a) => ({ uri: a.uri, base64: a.base64 ?? null }));
}
