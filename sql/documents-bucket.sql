-- Bucket privé « documents » pour les pièces du dossier locataire (CNI, revenus).
-- À exécuter dans le SQL Editor Supabase UNIQUEMENT si le bucket n'existe pas déjà
-- (le web /app/profil uploade déjà dedans : vérifier dans Storage avant).
-- Convention de chemin partagée web + mobile : certs/<user_id>-<timestamp>-…

INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', false)
ON CONFLICT (id) DO NOTHING;

-- Policies owner-only : chaque utilisateur ne voit et n'écrit que ses propres
-- fichiers, identifiés par le préfixe certs/<son uid>-
DROP POLICY IF EXISTS "documents_insert_own" ON storage.objects;
CREATE POLICY "documents_insert_own" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'documents'
    AND name LIKE 'certs/' || auth.uid()::text || '-%'
  );

DROP POLICY IF EXISTS "documents_select_own" ON storage.objects;
CREATE POLICY "documents_select_own" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'documents'
    AND name LIKE 'certs/' || auth.uid()::text || '-%'
  );

DROP POLICY IF EXISTS "documents_delete_own" ON storage.objects;
CREATE POLICY "documents_delete_own" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'documents'
    AND name LIKE 'certs/' || auth.uid()::text || '-%'
  );
