import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients, spacing } from '@/lib/theme';

interface Props {
  onPass: () => void;
  onSuper: () => void;
  onLike: () => void;
  disabled?: boolean;
}

export default function ActionButtons({ onPass, onSuper, onLike, disabled }: Props) {
  return (
    <View style={[styles.row, disabled && styles.disabled]}>
      <Pressable
        onPress={onPass}
        disabled={disabled}
        style={({ pressed }) => [styles.button, styles.pass, pressed && styles.pressed]}
      >
        <Ionicons name="close" size={28} color={colors.danger} />
      </Pressable>

      <Pressable
        onPress={onSuper}
        disabled={disabled}
        style={({ pressed }) => [styles.button, styles.super, pressed && styles.pressed]}
      >
        <Ionicons name="star" size={22} color={colors.indigo} />
      </Pressable>

      <Pressable
        onPress={onLike}
        disabled={disabled}
        style={({ pressed }) => [pressed && styles.pressed]}
      >
        <LinearGradient colors={gradients.cta} style={[styles.button, styles.like]}>
          <Ionicons name="heart" size={26} color="#fff" />
        </LinearGradient>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.md,
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: colors.card,
  },
  pass: {
    width: 56,
    height: 56,
    borderWidth: 1.5,
    borderColor: 'rgba(239,68,68,0.5)',
  },
  super: {
    width: 48,
    height: 48,
    borderWidth: 1.5,
    borderColor: 'rgba(99,102,241,0.5)',
  },
  like: {
    width: 56,
    height: 56,
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.95 }],
  },
  disabled: {
    opacity: 0.4,
  },
});
