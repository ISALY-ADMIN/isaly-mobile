import React, { useEffect, useState } from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth';
import { registerForPushNotifications } from '@/lib/notifications';
import { supabase } from '@/lib/supabase';
import { colors, fonts } from '@/lib/theme';

/** Compte les messages non lus (realtime) pour le badge de l'onglet Messages. */
function useUnreadCount(userId?: string): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let mounted = true;

    const fetchCount = async () => {
      const { data: convs } = await supabase
        .from('conversations')
        .select('id')
        .or(`user1_id.eq.${userId},user2_id.eq.${userId}`);
      const ids = (convs ?? []).map((c: { id: string }) => c.id);
      if (ids.length === 0) {
        if (mounted) setCount(0);
        return;
      }
      const { count: unread } = await supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .in('conversation_id', ids)
        .eq('read', false)
        .neq('sender_id', userId);
      if (mounted) setCount(unread ?? 0);
    };

    fetchCount();
    const channel = supabase
      .channel(`unread-badge-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages' },
        fetchCount
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [userId]);

  return count;
}

export default function TabsLayout() {
  const { session, profile } = useAuth();
  const unread = useUnreadCount(session?.user.id);
  // Le toggle des paramètres met à jour le profil dans le contexte : les tabs
  // se reconfigurent immédiatement, sans relancer l'app.
  const isLoueur = profile?.role === 'loueur';

  useEffect(() => {
    if (session) {
      registerForPushNotifications(session.user.id).catch(() => {});
    }
  }, [session]);

  return (
    <Tabs
      initialRouteName="accueil"
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: 'rgba(10,10,10,0.95)',
          borderTopWidth: 1,
          borderTopColor: colors.cardBorder,
        },
        tabBarActiveTintColor: colors.mint,
        tabBarInactiveTintColor: 'rgba(255,255,255,0.4)',
        tabBarLabelStyle: {
          fontFamily: fonts.medium,
          fontSize: 11,
        },
      }}
    >
      {/* ── Accueil (dashboard bento, visible dans les deux modes) ── */}
      <Tabs.Screen
        name="accueil"
        options={{
          title: 'Accueil',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'grid' : 'grid-outline'} size={24} color={color} />
          ),
        }}
      />
      {/* ── Onglets loueur (masqués en mode locataire via href: null) ── */}
      <Tabs.Screen
        name="mes-annonces"
        options={{
          href: isLoueur ? undefined : null,
          title: 'Mes annonces',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="candidats"
        options={{
          href: isLoueur ? undefined : null,
          title: 'Candidats',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'people' : 'people-outline'} size={24} color={color} />
          ),
        }}
      />
      {/* ── Onglets locataire (masqués en mode loueur) ── */}
      <Tabs.Screen
        name="swipe"
        options={{
          href: isLoueur ? null : undefined,
          title: 'Swipe',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'heart' : 'heart-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="recherche"
        options={{
          href: isLoueur ? null : undefined,
          title: 'Recherche',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'search' : 'search-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: 'Messages',
          tabBarBadge: unread > 0 ? (unread > 9 ? '9+' : unread) : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.mint,
            color: '#0A0A0A',
            fontFamily: fonts.bold,
            fontSize: 10,
          },
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'chatbubble' : 'chatbubble-outline'}
              size={24}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profil"
        options={{
          title: 'Profil',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={24} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
