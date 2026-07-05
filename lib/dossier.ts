import { decode } from 'base64-arraybuffer';
import { hasCompletedTest } from './matching';
import { supabase } from './supabase';
import type { Profile, UserDocument, UserDocumentType } from '@/types/database';

/** Bucket privé partagé avec le web (upload CNI depuis /app/profil). */
const DOCUMENTS_BUCKET = 'documents';

export interface DossierItem {
  key: 'photo' | 'bio' | 'ville-budget' | 'test' | 'cni' | 'revenus';
  title: string;
  subtitle: string;
  done: boolean;
  optional?: boolean;
}

/** Bio considérée complète à partir de 50 caractères (plus strict que le web). */
export const BIO_MIN_LENGTH = 50;

/**
 * Checklist du dossier locataire. Les 5 premiers items sont obligatoires,
 * le justificatif de revenus est optionnel (recommandé).
 */
export function dossierChecklist(
  profile: Profile | null,
  documents: UserDocument[]
): DossierItem[] {
  const hasIncomeDoc = documents.some((d) => d.type === 'income');
  return [
    {
      key: 'photo',
      title: 'Photo de profil',
      subtitle: 'Les profils avec photo reçoivent 3x plus de réponses',
      done: !!profile?.avatar_url,
    },
    {
      key: 'bio',
      title: 'Bio complétée',
      subtitle: `Présente-toi en ${BIO_MIN_LENGTH} caractères minimum`,
      done: (profile?.bio?.length ?? 0) >= BIO_MIN_LENGTH,
    },
    {
      key: 'ville-budget',
      title: 'Ville et budget',
      subtitle: 'Indispensables pour le matching',
      done: !!profile?.city && (profile?.budget_max ?? 0) > 0,
    },
    {
      key: 'test',
      title: 'Test de compatibilité',
      subtitle: 'La base du matching avec les colocs',
      // Structure 5 dimensions uniquement : un ancien format (tags) compte
      // comme non complété et invite à refaire le test.
      done: hasCompletedTest(profile?.matching_data),
    },
    {
      key: 'cni',
      title: "Pièce d'identité",
      subtitle: 'CNI ou passeport — vérifie ton identité',
      done: (profile?.cert_level ?? 0) >= 2,
    },
    {
      key: 'revenus',
      title: 'Justificatif de revenus / garant',
      subtitle: 'Renforce ta candidature auprès des loueurs',
      done: hasIncomeDoc,
      optional: true,
    },
  ];
}

/** Progression 0..1 sur les 5 items obligatoires. */
export function dossierProgress(items: DossierItem[]): number {
  const mandatory = items.filter((i) => !i.optional);
  if (mandatory.length === 0) return 0;
  return mandatory.filter((i) => i.done).length / mandatory.length;
}

/** Badge « Dossier vérifié » : identité vérifiée (cert_level 2) + 100 %. */
export function isDossierVerified(profile: Profile | null, progress: number): boolean {
  return (profile?.cert_level ?? 0) >= 2 && progress >= 1;
}

/**
 * Complétude du profil public (même barème 5 items que l'écran profil),
 * réutilisée pour afficher le niveau de dossier des candidats côté loueur.
 */
export function profileCompletionRatio(profile: Profile | null): number {
  if (!profile) return 0;
  const checks = [
    !!profile.avatar_url,
    !!profile.bio,
    !!profile.city,
    !!profile.budget_max,
    (profile.matching_data?.lifestyle?.length ?? 0) > 0,
  ];
  return checks.filter(Boolean).length / checks.length;
}

/** Documents déjà uploadés par l'utilisateur (CNI, revenus). */
export async function fetchUserDocuments(userId: string): Promise<UserDocument[]> {
  const { data } = await supabase
    .from('user_documents')
    .select('*')
    .eq('user_id', userId);
  return (data as UserDocument[] | null) ?? [];
}

/**
 * Upload d'un document (base64 → bucket privé « documents »), même flow que le
 * web : insertion dans user_documents (statut pending) puis, pour une pièce
 * d'identité, passage du profil à cert_level 2.
 */
export async function uploadUserDocument(
  userId: string,
  type: UserDocumentType,
  base64: string
): Promise<void> {
  // Même convention de chemin que le web : certs/<userId>-<timestamp>-…
  const path = `certs/${userId}-${Date.now()}-${type}.jpg`;
  const { error } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(path, decode(base64), { contentType: 'image/jpeg' });
  if (error) {
    if (/bucket not found/i.test(error.message)) {
      throw new Error(
        "Le stockage des documents n'est pas configuré côté Supabase (bucket « documents » manquant)."
      );
    }
    throw new Error(`Envoi du document impossible : ${error.message}`);
  }

  const { data: urlData } = supabase.storage.from(DOCUMENTS_BUCKET).getPublicUrl(path);
  // Comme sur le web : l'insertion user_documents est best-effort.
  try {
    await supabase.from('user_documents').insert({
      user_id: userId,
      type,
      url: urlData.publicUrl,
      status: 'pending',
    });
  } catch {}

  if (type === 'identity') {
    const { error: certError } = await supabase
      .from('profiles')
      .update({ cert_level: 2 })
      .eq('id', userId);
    if (certError) {
      throw new Error(`Document envoyé mais certification non mise à jour : ${certError.message}`);
    }
  }
}
