import React, { useEffect, useMemo } from 'react';
import { Dimensions, Modal, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import { colors, fonts, spacing } from '@/lib/theme';
import type { Profile } from '@/types/database';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const CONFETTI_COLORS = ['#10B981', '#6366F1', '#FFFFFF', '#059669'];

interface Props {
  profile: Profile | null;
  onMessage: () => void;
  onContinue: () => void;
}

function ConfettiPiece({ index }: { index: number }) {
  const fall = useSharedValue(0);
  const startX = useMemo(() => Math.random() * SCREEN_W, []);
  const color = CONFETTI_COLORS[index % CONFETTI_COLORS.length];
  const size = 6 + Math.random() * 6;
  const drift = useMemo(() => (Math.random() - 0.5) * 120, []);

  useEffect(() => {
    fall.value = withDelay(
      index * 60,
      withTiming(1, { duration: 1800 + Math.random() * 800 })
    );
  }, [fall, index]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: -40 + fall.value * (SCREEN_H + 80) },
      { translateX: fall.value * drift },
      { rotate: `${fall.value * 540}deg` },
    ],
    opacity: 1 - fall.value * 0.6,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.confetti,
        { left: startX, width: size, height: size * 1.6, backgroundColor: color },
        style,
      ]}
    />
  );
}

export default function MatchOverlay({ profile, onMessage, onContinue }: Props) {
  const scale = useSharedValue(0.6);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (profile) {
      scale.value = 0.6;
      opacity.value = 0;
      scale.value = withSpring(1, { damping: 12 });
      opacity.value = withTiming(1, { duration: 250 });
    }
  }, [profile, scale, opacity]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  if (!profile) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onContinue}>
      <View style={styles.backdrop}>
        {Array.from({ length: 16 }, (_, i) => (
          <ConfettiPiece key={i} index={i} />
        ))}

        <Animated.View style={[styles.content, cardStyle]}>
          <Text style={styles.title}>C'est un match !</Text>
          <Text style={styles.subtitle}>
            {profile.first_name ?? 'Ce profil'} et toi vous êtes likés mutuellement 🎉
          </Text>

          <Avatar uri={profile.avatar_url} name={profile.first_name} size={120} />

          <View style={styles.actions}>
            <Button title="Envoyer un message" onPress={onMessage} />
            <Button title="Continuer à swiper" variant="ghost" onPress={onContinue} />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  confetti: {
    position: 'absolute',
    top: 0,
    borderRadius: 2,
  },
  content: {
    alignItems: 'center',
    gap: spacing.lg,
    width: '100%',
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 34,
    color: colors.mint,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  actions: {
    alignSelf: 'stretch',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});
