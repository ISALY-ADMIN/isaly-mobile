import React, { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { useAuth } from '@/lib/auth';
import { colors, fonts, spacing } from '@/lib/theme';

export default function ParrainageScreen() {
  const { profile } = useAuth();
  const [copied, setCopied] = useState(false);

  const code = profile?.referral_code ?? null;
  const count = profile?.referral_count ?? 0;
  const link = code ? `https://isaly.fr/inscription?parrain=${code}` : null;

  const copy = async () => {
    if (!code) return;
    await Clipboard.setStringAsync(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const share = async () => {
    if (!link) return;
    await Share.share({
      message: `Rejoins-moi sur ISALY pour trouver ta coloc idéale ! Utilise mon code ${code} : ${link}`,
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="Parrainage" />

      <View style={styles.content}>
        <Text style={styles.emoji}>🎁</Text>
        <Text style={styles.title}>Invite tes amis</Text>
        <Text style={styles.subtitle}>
          Partage ton code de parrainage : chaque ami inscrit fait grimper ton niveau de
          certification.
        </Text>

        {code ? (
          <>
            <Pressable onPress={copy}>
              <Card style={styles.codeCard}>
                <Text style={styles.code}>{code}</Text>
                <View style={styles.copyRow}>
                  <Ionicons
                    name={copied ? 'checkmark' : 'copy-outline'}
                    size={16}
                    color={copied ? colors.mint : colors.textSecondary}
                  />
                  <Text style={[styles.copyLabel, copied && styles.copiedLabel]}>
                    {copied ? 'Copié !' : 'Appuie pour copier'}
                  </Text>
                </View>
              </Card>
            </Pressable>

            <Card style={styles.statCard}>
              <Text style={styles.statValue}>{count}</Text>
              <Text style={styles.statLabel}>
                filleul{count > 1 ? 's' : ''} inscrit{count > 1 ? 's' : ''}
              </Text>
            </Card>

            <Button title="Partager mon code" onPress={share} style={styles.shareButton} />
          </>
        ) : (
          <Card style={styles.codeCard}>
            <Text style={styles.noCode}>
              Ton code de parrainage sera bientôt disponible. Complète ton profil sur isaly.fr
              pour l'activer.
            </Text>
          </Card>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    flex: 1,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.xl,
  },
  emoji: {
    fontSize: 56,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 24,
    color: colors.text,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  codeCard: {
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'stretch',
    paddingVertical: spacing.lg,
    marginTop: spacing.md,
  },
  code: {
    fontFamily: fonts.bold,
    fontSize: 28,
    letterSpacing: 4,
    color: colors.mint,
  },
  copyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  copyLabel: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  copiedLabel: {
    color: colors.mint,
  },
  statCard: {
    alignItems: 'center',
    gap: 2,
    alignSelf: 'stretch',
  },
  statValue: {
    fontFamily: fonts.bold,
    fontSize: 32,
    color: colors.text,
  },
  statLabel: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  noCode: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  shareButton: {
    alignSelf: 'stretch',
    marginTop: spacing.sm,
  },
});
