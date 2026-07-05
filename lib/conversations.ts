import { supabase } from './supabase';

/**
 * Retourne l'id de la conversation entre les deux utilisateurs,
 * en la créant si elle n'existe pas encore.
 */
export async function getOrCreateConversation(
  meId: string,
  otherId: string
): Promise<string> {
  const { data: existing } = await supabase
    .from('conversations')
    .select('id')
    .or(
      `and(user1_id.eq.${meId},user2_id.eq.${otherId}),and(user1_id.eq.${otherId},user2_id.eq.${meId})`
    )
    .maybeSingle();
  if (existing) return existing.id;

  const { data, error } = await supabase
    .from('conversations')
    .insert({ user1_id: meId, user2_id: otherId })
    .select('id')
    .single();
  if (error) throw error;
  return data.id;
}
