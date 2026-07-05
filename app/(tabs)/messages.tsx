import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import ConversationItem, {
  ConversationPreview,
} from '@/components/messages/ConversationItem';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';
import type { Conversation, Message, Profile } from '@/types/database';

export default function MessagesScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const [previews, setPreviews] = useState<ConversationPreview[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session) return;
    const me = session.user.id;
    setError(null);

    const { data: convs, error: convError } = await supabase
      .from('conversations')
      .select('*')
      .or(`user1_id.eq.${me},user2_id.eq.${me}`);

    if (convError) {
      setError('Impossible de charger tes conversations.');
      setPreviews([]);
      return;
    }

    const conversations = (convs ?? []) as Conversation[];
    if (conversations.length === 0) {
      setPreviews([]);
      return;
    }

    const otherIds = conversations.map((c) => (c.user1_id === me ? c.user2_id : c.user1_id));
    const convIds = conversations.map((c) => c.id);

    const [{ data: profilesData }, { data: messagesData }] = await Promise.all([
      supabase.from('profiles').select('id, first_name, avatar_url').in('id', otherIds),
      supabase
        .from('messages')
        .select('*')
        .in('conversation_id', convIds)
        .order('created_at', { ascending: false })
        .limit(300),
    ]);

    const profileById = new Map(
      ((profilesData ?? []) as Pick<Profile, 'id' | 'first_name' | 'avatar_url'>[]).map(
        (p) => [p.id, p]
      )
    );
    const messages = (messagesData ?? []) as Message[];

    const result: ConversationPreview[] = conversations.map((conv) => {
      const otherId = conv.user1_id === me ? conv.user2_id : conv.user1_id;
      const convMessages = messages.filter((m) => m.conversation_id === conv.id);
      return {
        conversationId: conv.id,
        other:
          profileById.get(otherId) ?? { id: otherId, first_name: null, avatar_url: null },
        lastMessage: convMessages[0] ?? null,
        unreadCount: convMessages.filter((m) => !m.read && m.sender_id !== me).length,
      };
    });

    result.sort((a, b) => {
      const ta = a.lastMessage ? new Date(a.lastMessage.created_at).getTime() : 0;
      const tb = b.lastMessage ? new Date(b.lastMessage.created_at).getTime() : 0;
      return tb - ta;
    });

    setPreviews(result);
  }, [session]);

  useEffect(() => {
    load();
    if (!session) return;
    const channel = supabase
      .channel(`conversations-list-${session.user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages' },
        () => load()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [load, session]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text style={styles.title}>Messages</Text>

      {previews === null ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.mint} size="large" />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>{error}</Text>
        </View>
      ) : previews.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyEmoji}>💬</Text>
          <Text style={styles.emptyTitle}>Pas encore de conversations</Text>
          <Text style={styles.emptyText}>
            Swipe des profils pour matcher et lancer la discussion !
          </Text>
        </View>
      ) : (
        <FlatList
          data={previews}
          keyExtractor={(item) => item.conversationId}
          renderItem={({ item }) => (
            <ConversationItem
              preview={item}
              onPress={() => router.push(`/chat/${item.conversationId}`)}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 24,
    color: colors.text,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  emptyEmoji: {
    fontSize: 48,
  },
  emptyTitle: {
    fontFamily: fonts.semibold,
    fontSize: 18,
    color: colors.text,
  },
  emptyText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
