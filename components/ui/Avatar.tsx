import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { fonts, gradients } from '@/lib/theme';

interface Props {
  uri?: string | null;
  name?: string | null;
  size?: number;
}

export default function Avatar({ uri, name, size = 48 }: Props) {
  const rounded = { width: size, height: size, borderRadius: size / 2 };

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={rounded}
        contentFit="cover"
        transition={150}
        cachePolicy="memory-disk"
      />
    );
  }

  const initial = (name?.trim()?.[0] ?? '?').toUpperCase();

  return (
    <LinearGradient colors={gradients.avatarFallback} style={[rounded, styles.fallback]}>
      <Text style={[styles.initial, { fontSize: size * 0.42 }]}>{initial}</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: fonts.bold,
    color: '#fff',
  },
});
