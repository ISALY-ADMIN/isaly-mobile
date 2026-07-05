import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, gradients, spacing } from '@/lib/theme';
import type { Message } from '@/types/database';

interface Props {
  message: Message;
  isMine: boolean;
}

export default function MessageBubble({ message, isMine }: Props) {
  const time = new Date(message.created_at).toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (isMine) {
    return (
      <View style={[styles.wrapper, styles.wrapperMine]}>
        <LinearGradient
          colors={gradients.cta}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.bubble, styles.bubbleMine, message.pending && styles.pending]}
        >
          <Text style={styles.textMine}>{message.content}</Text>
        </LinearGradient>
        <Text style={styles.time}>{message.pending ? 'Envoi…' : time}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.wrapper, styles.wrapperOther]}>
      <View style={[styles.bubble, styles.bubbleOther]}>
        <Text style={styles.textOther}>{message.content}</Text>
      </View>
      <Text style={styles.time}>{time}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    maxWidth: '78%',
    marginVertical: 3,
    gap: 2,
  },
  wrapperMine: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  wrapperOther: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  bubble: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: 18,
  },
  bubbleMine: {
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderBottomLeftRadius: 4,
  },
  pending: {
    opacity: 0.6,
  },
  textMine: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: '#fff',
  },
  textOther: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.text,
  },
  time: {
    fontFamily: fonts.regular,
    fontSize: 10,
    color: colors.textMuted,
    marginHorizontal: 4,
  },
});
