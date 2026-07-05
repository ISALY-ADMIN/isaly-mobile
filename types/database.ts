export type UserType = 'locataire' | 'loueur';

export interface MatchingData {
  lifestyle?: string[];
  personality?: string[];
  interests?: string[];
  /** ISO — présent quand le test de compatibilité a été complété (même clé que le web). */
  completed_at?: string;
  [key: string]: unknown;
}

export interface Profile {
  id: string;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  city: string | null;
  bio: string | null;
  budget_max: number | null;
  cert_level: number | null;
  matching_data: MatchingData | null;
  referral_code: string | null;
  referral_count: number | null;
  /** Colonne `role` en base (locataire | loueur) : LA référence du mode actif (NULL = locataire). Même colonne que le site web. */
  role: UserType | null;
  onboarding_completed: boolean | null;
}

export type BoostTier = 'standard' | 'featured' | 'priority';

export interface Listing {
  id: string;
  owner_id: string;
  title: string;
  city: string;
  neighborhood: string | null;
  rent: number;
  charges: number | null;
  photos: string[] | null;
  description: string | null;
  is_active: boolean;
  boost_tier: BoostTier | null;
  boost_expires_at?: string | null;
  surface: number | null;
  rooms_available: number | null;
  occupants_current?: number | null;
  capacity_total?: number | null;
  /** Migration 28 : peuvent être absentes/null. */
  meuble?: boolean | null;
  animaux_ok?: boolean | null;
  non_fumeur?: boolean | null;
  created_at?: string;
}

export type UserDocumentType = 'identity' | 'income';

/** Table user_documents, partagée avec le web (upload CNI → cert_level 2). */
export interface UserDocument {
  id: string;
  user_id: string;
  type: UserDocumentType;
  url: string;
  status: 'pending' | 'verified' | 'rejected';
  created_at?: string;
}

export type LeaseStatus = 'active' | 'ended' | 'pending';

export interface Lease {
  id: string;
  tenant_id: string;
  owner_id: string;
  listing_id: string | null;
  address: string | null;
  city: string | null;
  monthly_rent: number | null;
  /** Migration 21 : peuvent être absentes si non exécutée. */
  charges_amount?: number | null;
  deposit_amount?: number | null;
  start_date: string | null;
  end_date: string | null;
  nb_roommates: number | null;
  status: LeaseStatus;
}

export type RentPaymentStatus = 'pending' | 'paid' | 'late';

export interface RentPayment {
  id: string;
  lease_id: string;
  tenant_id: string | null;
  amount: number | null;
  /** Premier jour du mois concerné (YYYY-MM-DD). */
  month: string;
  status: RentPaymentStatus;
  due_date: string | null;
  paid_at: string | null;
}

export type MaintenanceStatus = 'sent' | 'received' | 'in_progress' | 'resolved';

export interface MaintenanceRequest {
  id: string;
  lease_id: string;
  tenant_id: string | null;
  category: string | null;
  title: string;
  description: string | null;
  status: MaintenanceStatus;
  created_at: string;
  photo_url?: string | null;
  bailleur_comment?: string | null;
}

export interface Match {
  id: string;
  user1_id: string;
  user2_id: string;
  created_at: string;
}

export interface Conversation {
  id: string;
  user1_id: string;
  user2_id: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  read: boolean;
  created_at: string;
  /** Local uniquement : message en cours d'envoi (optimistic update). */
  pending?: boolean;
}

export interface AppNotification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
}

export type FavoriteTargetType = 'profile' | 'listing';

export interface Favorite {
  id: string;
  user_id: string;
  target_id: string;
  target_type: FavoriteTargetType;
}

export interface UserReview {
  id: string;
  reviewer_id: string;
  reviewed_id: string;
  rating: number;
  comment: string | null;
  created_at?: string;
}

export interface PushSubscriptionRow {
  id: string;
  user_id: string;
  subscription: Record<string, unknown>;
}
