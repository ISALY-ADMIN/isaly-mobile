import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Avatar from '@/components/ui/Avatar';
import ChatInput from '@/components/messages/ChatInput';
import MessageBubble from '@/components/messages/MessageBubble';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';
import type { Conversation, Message, Profile } from '@/types/database';

type OtherProfile = Pick<Profile, 'id' | 'first_name' | 'avatar_url'>;

export default function ChatScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const me = session?.user.id;

  const [other, setOther] = useState<OtherProfile | null>(null);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const tempCounter = useRef(0);

  const markRead = useCallback(async () => {
    if (!me || !id) return;
    await supabase
      .from('messages')
      .update({ read: true })
      .eq('conversation_id', id)
      .neq('sender_id', me)
      .eq('read', false);
  }, [id, me]);

  useEffect(() => {
    if (!me || !id) return;
    let cancelled = false;

    (async () => {
      const [{ data: conv, error: convError }, { data: msgs, error: msgError }] =
        await Promise.all([
          supabase.from('conversations').select('*').eq('id', id).maybeSingle(),
          supabase
            .from('messages')
            .select('*')
            .eq('conversation_id', id)
            .order('created_at', { ascending: true }),
        ]);

      if (cancelled) return;
      if (convError || msgError || !conv) {
        setError('Impossible de charger la conversation.');
        setMessages([]);
        return;
      }

      const conversation = conv as Conversation;
      const otherId =
        conversation.user1_id === me ? conversation.user2_id : conversation.user1_id;
      const { data: profileData } = await supabase
        .from('profiles')
        .select('id, first_name, avatar_url')
        .eq('id', otherId)
        .maybeSingle();

      if (cancelled) return;
      setOther(
        (profileData as OtherProfile | null) ?? {
          id: otherId,
          first_name: null,
          avatar_url: null,
        }
      );
      setMessages((msgs ?? []) as Message[]);
      markRead();
    })();

    const channel = supabase
      .channel(`chat-${id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${id}`,
        },
        (payload) => {
          const incoming = payload.new as Message;
          setMessages((prev) => {
            if (!prev || prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          });
          if (incoming.sender_id !== me) markRead();
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [id, me, markRead]);

  const send = async (content: string) => {
    if (!me || !id) return;
    const tempId = `temp-${Date.now()}-${tempCounter.current++}`;
    const optimistic: Message = {
      id: tempId,
      conversation_id: id,
      sender_id: me,
      content,
      read: false,
      created_at: new Date().toISOString(),
      pending: true,
    };
    setMessages((prev) => [...(prev ?? []), optimistic]);
    setSending(true);
    try {
      const { data, error: sendError } = await supabase
        .from('messages')
        .insert({ conversation_id: id, sender_id: me, content })
        .select('*')
        .single();
      if (sendError) throw sendError;
      const saved = data as Message;
      setMessages((prev) =>
        (prev ?? [])
          .filter((m) => m.id !== saved.id)
          .map((m) => (m.id === tempId ? saved : m))
      );
    } catch {
      setMessages((prev) => (prev ?? []).filter((m) => m.id !== tempId));
      setError("Message non envoyé. Vérifie ta connexion.");
    } finally {
      setSending(false);
    }
  };

  // FlatList inversée : le plus récent en premier dans les données.
  const inverted = useMemo(() => [...(messages ?? [])].reverse(), [messages]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.close}>
          <Ionicons name="chevron-down" size={26} color={colors.text} />
        </Pressable>
        <Avatar uri={other?.avatar_url} name={other?.first_name} size={36} />
        <Text style={styles.name} numberOfLines={1}>
          {other?.first_name ?? '…'}
        </Text>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {messages === null ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.mint} size="large" />
          </View>
        ) : messages.length === 0 && !error ? (
          <View style={styles.center}>
            <Text style={styles.emptyEmoji}>👋</Text>
            <Text style={styles.emptyText}>
              C'est un match ! Lance la conversation avec {other?.first_name ?? 'ton match'}.
            </Text>
          </View>
        ) : (
          <FlatList
            data={inverted}
            inverted
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <MessageBubble message={item} isMine={item.sender_id === me} />
            )}
            contentContainerStyle={styles.list}
          />
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <ChatInput onSend={send} disabled={sending || !messages} />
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  close: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    flex: 1,
    fontFamily: fonts.semibold,
    fontSize: 17,
    color: colors.text,
  },
  list: {
    paddingHorizontal: spacing.md,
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
  emptyText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  error: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.danger,
    textAlign: 'center',
    paddingVertical: spacing.xs,
  },
});
