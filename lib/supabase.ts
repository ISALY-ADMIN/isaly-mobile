import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { decode } from 'base64-arraybuffer';
import type { Profile } from '@/types/database';

// Termine proprement la session d'auth navigateur quand l'app est rouverte
// via le deep link de retour OAuth.
WebBrowser.maybeCompleteAuthSession();

const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://fmrsrwvcybpbotgfewls.supabase.co';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

if (!SUPABASE_ANON_KEY) {
  console.warn(
    '[ISALY] EXPO_PUBLIC_SUPABASE_ANON_KEY manquante. Copie .env.example vers .env et renseigne la clé.'
  );
}

// SecureStore limite chaque entrée à ~2048 octets ; la session Supabase est
// plus grosse, on la découpe donc en chunks.
const CHUNK_SIZE = 2000;

const ChunkedSecureStoreAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    const count = await SecureStore.getItemAsync(`${key}__chunks`);
    if (!count) return SecureStore.getItemAsync(key);
    let value = '';
    for (let i = 0; i < Number(count); i++) {
      const chunk = await SecureStore.getItemAsync(`${key}__${i}`);
      if (chunk === null) return null;
      value += chunk;
    }
    return value;
  },
  setItem: async (key: string, value: string): Promise<void> => {
    const chunks: string[] = [];
    for (let i = 0; i < value.length; i += CHUNK_SIZE) {
      chunks.push(value.slice(i, i + CHUNK_SIZE));
    }
    await SecureStore.setItemAsync(`${key}__chunks`, String(chunks.length));
    await Promise.all(chunks.map((chunk, i) => SecureStore.setItemAsync(`${key}__${i}`, chunk)));
  },
  removeItem: async (key: string): Promise<void> => {
    const count = await SecureStore.getItemAsync(`${key}__chunks`);
    if (count) {
      await Promise.all(
        Array.from({ length: Number(count) }, (_, i) =>
          SecureStore.deleteItemAsync(`${key}__${i}`)
        )
      );
      await SecureStore.deleteItemAsync(`${key}__chunks`);
    }
    await SecureStore.deleteItemAsync(key);
  },
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: ChunkedSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    // PKCE : le retour OAuth passe par un ?code= échangeable côté client,
    // plus fiable sur mobile que les tokens en fragment d'URL.
    flowType: 'pkce',
  },
});

/** Crée une session à partir de l'URL de retour OAuth (tokens dans le fragment). */
export async function createSessionFromUrl(url: string): Promise<void> {
  const parsed = new URL(url);
  const fragment = parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash;
  const params = new URLSearchParams(fragment || parsed.search);
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  const code = params.get('code');
  if (access_token && refresh_token) {
    const { error } = await supabase.auth.setSession({ access_token, refresh_token });
    if (error) throw error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
  }
}

/**
 * URL de retour OAuth vers l'app.
 * - Expo Go : exp://<ip>:8081/--/google-auth (déduit automatiquement)
 * - Build natif : isaly://google-auth (scheme déclaré dans app.json)
 * Cette URL doit figurer dans Supabase Dashboard → Auth → URL Configuration
 * → Redirect URLs, sinon Supabase retombe sur la Site URL (isaly.fr).
 */
export const oauthRedirectTo = Linking.createURL('google-auth');

/** Connexion Google via navigateur système + deep link retour. */
export async function signInWithGoogle(): Promise<void> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: oauthRedirectTo, skipBrowserRedirect: true },
  });
  if (error || !data?.url) throw error ?? new Error('OAuth indisponible');
  const result = await WebBrowser.openAuthSessionAsync(data.url, oauthRedirectTo);
  if (result.type === 'success' && result.url) {
    await createSessionFromUrl(result.url);
  }
  // result.type === 'dismiss' sur Android quand le navigateur se ferme via le
  // deep link : la session est alors créée par le handler d'URL du layout racine.
}

/**
 * Met à jour le profil de l'utilisateur (upsert : la ligne existe déjà via le
 * trigger handle_new_user, mais l'upsert couvre le cas où elle manquerait).
 * Renvoie null si OK, sinon un message d'erreur affichable, et logge le
 * détail Supabase (code, message, details) pour le diagnostic.
 */
export async function saveProfile(
  userId: string,
  patch: Partial<Omit<Profile, 'id'>>
): Promise<string | null> {
  const { error } = await supabase.from('profiles').upsert({ id: userId, ...patch });
  if (error) {
    console.error(
      '[ISALY] Sauvegarde profil échouée :',
      JSON.stringify({ code: error.code, message: error.message, details: error.details, hint: error.hint })
    );
    return `Impossible de sauvegarder : ${error.message}`;
  }
  return null;
}

/** Upload une photo (base64) dans le bucket avatars et met à jour le profil. */
export async function uploadAvatar(userId: string, base64: string): Promise<string> {
  const path = `${userId}/avatar-${Date.now()}.jpg`;
  // Sur React Native, on envoie un ArrayBuffer (via base64-arraybuffer) :
  // Blob n'est pas fiable avec le fetch de RN.
  const { error } = await supabase.storage
    .from('avatars')
    .upload(path, decode(base64), { contentType: 'image/jpeg', upsert: true });
  if (error) {
    console.error('[ISALY] Upload avatar échoué :', JSON.stringify(error));
    if (/bucket not found/i.test(error.message)) {
      throw new Error(
        "Le stockage des photos n'est pas encore configuré (bucket « avatars » manquant côté Supabase)."
      );
    }
    throw new Error(`Envoi de la photo impossible : ${error.message}`);
  }
  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  const { error: updateError } = await supabase
    .from('profiles')
    .update({ avatar_url: data.publicUrl })
    .eq('id', userId);
  if (updateError) {
    console.error('[ISALY] Mise à jour avatar_url échouée :', JSON.stringify(updateError));
    throw new Error(`Photo envoyée mais profil non mis à jour : ${updateError.message}`);
  }
  return data.publicUrl;
}

/** Traduit les erreurs Supabase courantes en français. */
export function frError(message?: string | null): string {
  if (!message) return 'Une erreur est survenue. Réessaie.';
  const map: Array<[RegExp, string]> = [
    [/invalid login credentials/i, 'Email ou mot de passe incorrect.'],
    [/email not confirmed/i, 'Confirme ton email avant de te connecter.'],
    [/user already registered/i, 'Un compte existe déjà avec cet email.'],
    [/password should be at least/i, 'Le mot de passe doit contenir au moins 6 caractères.'],
    [/unable to validate email/i, 'Adresse email invalide.'],
    [/rate limit/i, 'Trop de tentatives. Réessaie dans quelques minutes.'],
    [
      /error sending confirmation email/i,
      "Impossible d'envoyer l'email de confirmation. Le service email est momentanément indisponible, réessaie plus tard.",
    ],
    [/signups not allowed/i, 'Les inscriptions sont désactivées pour le moment.'],
    [/network|fetch/i, 'Problème de connexion. Vérifie ton réseau.'],
  ];
  for (const [pattern, fr] of map) {
    if (pattern.test(message)) return fr;
  }
  // Message non répertorié : on l'affiche tel quel plutôt que de le masquer,
  // sinon impossible de diagnostiquer (cf. « Error sending confirmation email »).
  return `Une erreur est survenue : ${message}`;
}
