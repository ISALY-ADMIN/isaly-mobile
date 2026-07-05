import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import { colors, fonts, spacing } from '@/lib/theme';

export default function Welcome() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.glow} pointerEvents="none" />

      <View style={styles.hero}>
        <Text style={styles.logo}>ISALY</Text>
        <Text style={styles.title}>
          Ta coloc idéale{'\n'}
          <Text style={styles.titleAccent}>existe déjà.</Text>
        </Text>
        <Text style={styles.subtitle}>
          Le matching intelligent qui te trouve les bons colocs, au bon endroit.
        </Text>
      </View>

      <View style={styles.actions}>
        <Button title="Créer un compte" onPress={() => router.push('/(auth)/register')} />
        <Button
          title="Se connecter"
          variant="ghost"
          onPress={() => router.push('/(auth)/login')}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    padding: spacing.lg,
    justifyContent: 'space-between',
  },
  glow: {
    position: 'absolute',
    top: '25%',
    alignSelf: 'center',
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: colors.mintGlow,
    transform: [{ scale: 1.4 }],
  },
  hero: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.md,
  },
  logo: {
    fontFamily: fonts.bold,
    fontSize: 22,
    letterSpacing: 6,
    color: colors.mint,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 42,
    lineHeight: 50,
    color: colors.text,
  },
  titleAccent: {
    color: colors.mint,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: colors.textSecondary,
  },
  actions: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
});
