import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Button from '@/components/ui/Button';
import { useAuth } from '@/lib/auth';
import { saveProfile } from '@/lib/supabase';
import { colors, fonts, radius, spacing } from '@/lib/theme';

const LIFESTYLE_TAGS = [
  '🌙 Couche-tard',
  '🌅 Lève-tôt',
  '🐾 Animaux ok',
  '🚭 Non-fumeur',
  '🚬 Fumeur ok',
  '💼 CDI',
  '🎓 Étudiant',
  '🏠 Télétravail',
  '🎉 Fêtard',
  '🧘 Calme',
  '🍳 Cuisine',
  '🎮 Gaming',
  '🏃 Sportif',
  '🌱 Végé',
  '🎵 Musique',
  '📚 Lecture',
];

export default function Step4Lifestyle() {
  const router = useRouter();
  const { session, profile } = useAuth();
  // L'onboarding web stocke lifestyle comme objet de scores numériques :
  // on ne pré-remplit qu'avec le format mobile (tableau de tags).
  const [selected, setSelected] = useState<string[]>(() => {
    const lifestyle = profile?.matching_data?.lifestyle;
    return Array.isArray(lifestyle) ? lifestyle : [];
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (tag: string) => {
    setSelected((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleNext = async () => {
    if (!session) return;
    setError(null);
    setSaving(true);
    const saveError = await saveProfile(session.user.id, {
      matching_data: { ...(profile?.matching_data ?? {}), lifestyle: selected },
    });
    setSaving(false);
    if (saveError) {
      setError(saveError);
      return;
    }
    router.push('/(onboarding)/step5-photo');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Ton mode de vie</Text>
      <Text style={styles.subtitle}>
        Sélectionne ce qui te correspond — c'est la base du matching (40 % du score).
      </Text>

      <ScrollView contentContainerStyle={styles.tags} showsVerticalScrollIndicator={false}>
        {LIFESTYLE_TAGS.map((tag) => {
          const isSelected = selected.includes(tag);
          return (
            <Pressable
              key={tag}
              onPress={() => toggle(tag)}
              style={[styles.tag, isSelected && styles.tagSelected]}
            >
              <Text style={[styles.tagText, isSelected && styles.tagTextSelected]}>
                {tag}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button
        title={selected.length > 0 ? `Continuer (${selected.length})` : 'Continuer'}
        onPress={handleNext}
        loading={saving}
        disabled={selected.length === 0}
      />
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
    lineHeight: 22,
    color: colors.textSecondary,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  tag: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  tagSelected: {
    backgroundColor: 'rgba(16,185,129,0.15)',
    borderColor: colors.mint,
  },
  tagText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textSecondary,
  },
  tagTextSelected: {
    color: colors.mint,
  },
  error: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.danger,
  },
});
