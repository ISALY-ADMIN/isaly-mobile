import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Button from '@/components/ui/Button';
import { useAuth } from '@/lib/auth';
import { saveProfile } from '@/lib/supabase';
import { colors, fonts, radius, spacing } from '@/lib/theme';
import type { UserType } from '@/types/database';

const OPTIONS: Array<{ type: UserType; emoji: string; title: string; description: string }> = [
  {
    type: 'locataire',
    emoji: '🔑',
    title: 'Locataire',
    description: 'Je cherche une coloc et des colocs compatibles.',
  },
  {
    type: 'loueur',
    emoji: '🏠',
    title: 'Loueur',
    description: 'Je propose une chambre ou un logement en colocation.',
  },
];

export default function Step1Type() {
  const router = useRouter();
  const { session } = useAuth();
  const [selected, setSelected] = useState<UserType | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleNext = async () => {
    if (!selected || !session) return;
    setError(null);
    setSaving(true);
    // La colonne en base s'appelle `role` (pas user_type).
    const saveError = await saveProfile(session.user.id, { role: selected });
    setSaving(false);
    if (saveError) {
      setError(saveError);
      return;
    }
    router.push('/(onboarding)/step2-city');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Tu es plutôt…</Text>
      <Text style={styles.subtitle}>On adapte ton expérience selon ton profil.</Text>

      <View style={styles.options}>
        {OPTIONS.map((option) => (
          <Pressable
            key={option.type}
            onPress={() => setSelected(option.type)}
            style={[styles.option, selected === option.type && styles.optionSelected]}
          >
            <Text style={styles.optionEmoji}>{option.emoji}</Text>
            <Text style={styles.optionTitle}>{option.title}</Text>
            <Text style={styles.optionDescription}>{option.description}</Text>
          </Pressable>
        ))}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button title="Continuer" onPress={handleNext} loading={saving} disabled={!selected} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 28,
    color: colors.text,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.textSecondary,
  },
  options: {
    flex: 1,
    gap: spacing.md,
    marginTop: spacing.md,
  },
  option: {
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    borderRadius: radius.card,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  optionSelected: {
    borderColor: colors.mint,
    backgroundColor: 'rgba(16,185,129,0.08)',
  },
  optionEmoji: {
    fontSize: 32,
  },
  optionTitle: {
    fontFamily: fonts.semibold,
    fontSize: 20,
    color: colors.text,
  },
  optionDescription: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
  },
  error: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.danger,
  },
});
