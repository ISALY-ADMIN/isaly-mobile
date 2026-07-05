import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Slider from '@react-native-community/slider';
import Button from '@/components/ui/Button';
import { useAuth } from '@/lib/auth';
import { saveProfile } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';

export default function Step3Budget() {
  const router = useRouter();
  const { session } = useAuth();
  const [budget, setBudget] = useState(600);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleNext = async () => {
    if (!session) return;
    setError(null);
    setSaving(true);
    const saveError = await saveProfile(session.user.id, { budget_max: budget });
    setSaving(false);
    if (saveError) {
      setError(saveError);
      return;
    }
    router.push('/(onboarding)/step4-lifestyle');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Ton budget max</Text>
      <Text style={styles.subtitle}>Loyer mensuel maximum, charges comprises.</Text>

      <View style={styles.sliderBlock}>
        <Text style={styles.budgetValue}>{budget} €</Text>
        <Text style={styles.budgetUnit}>par mois</Text>
        <Slider
          style={styles.slider}
          minimumValue={200}
          maximumValue={2000}
          step={25}
          value={budget}
          onValueChange={setBudget}
          minimumTrackTintColor={colors.mint}
          maximumTrackTintColor={colors.cardBorder}
          thumbTintColor={colors.mint}
        />
        <View style={styles.sliderLabels}>
          <Text style={styles.sliderLabel}>200 €</Text>
          <Text style={styles.sliderLabel}>2000 €</Text>
        </View>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button title="Continuer" onPress={handleNext} loading={saving} />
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
  sliderBlock: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xs,
  },
  budgetValue: {
    fontFamily: fonts.bold,
    fontSize: 56,
    color: colors.mint,
  },
  budgetUnit: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  slider: {
    width: '100%',
    height: 40,
  },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  sliderLabel: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textMuted,
  },
  error: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.danger,
  },
});
