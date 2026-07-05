import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, { SlideInLeft, SlideInRight } from 'react-native-reanimated';
import ProgressBar from '@/components/ui/ProgressBar';
import { useAuth } from '@/lib/auth';
import {
  buildMatchingData,
  DEALBREAKER_QUESTIONS,
  QUIZ_QUESTIONS,
  QUIZ_TOTAL_STEPS,
} from '@/lib/matching';
import { saveProfile } from '@/lib/supabase';
import { colors, fonts, radius, spacing } from '@/lib/theme';
import type { MatchingData as ProfileMatchingData } from '@/types/database';

/** Étape unifiée : 15 questions notées + 2 dealbreakers, mêmes cards. */
interface Step {
  id: string;
  question: string;
  options: readonly string[];
  isDealbreaker: boolean;
}

const STEPS: Step[] = [
  ...QUIZ_QUESTIONS.map((q) => ({
    id: q.id,
    question: q.question,
    options: q.options,
    isDealbreaker: false,
  })),
  ...DEALBREAKER_QUESTIONS.map((q) => ({
    id: q.id,
    question: q.question,
    options: q.options,
    isDealbreaker: true,
  })),
];

const AUTO_ADVANCE_MS = 220;

/**
 * Test de compatibilité 5 dimensions — même moteur que isaly.fr.
 * Une question par écran ; les réponses (0/33/66/100, index pour les
 * dealbreakers) sont converties en matching_data via buildMatchingData.
 */
export default function QuestionnaireScreen() {
  const router = useRouter();
  const { session, refreshProfile } = useAuth();

  const [stepIndex, setStepIndex] = useState(0);
  // 'forward' | 'back' pour orienter le slide Reanimated.
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  /** stepId → index de l'option choisie (0-3). */
  const [choices, setChoices] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const step = STEPS[stepIndex];
  const isLast = stepIndex === STEPS.length - 1;

  const finish = async (finalChoices: Record<string, number>) => {
    if (!session || saving) return;
    setError(null);
    setSaving(true);

    // Réponses notées : id de question → valeur 0/33/66/100.
    const answers: Record<string, number> = {};
    for (const q of QUIZ_QUESTIONS) {
      const idx = finalChoices[q.id];
      if (typeof idx === 'number') answers[q.id] = q.values[idx];
    }
    const matchingData = buildMatchingData(answers, {
      d_fumeur: finalChoices.d_fumeur ?? -1,
      d_animaux: finalChoices.d_animaux ?? -1,
    });

    // Le type du profil (JSONB souple) accepte la structure stricte du moteur.
    const saveError = await saveProfile(session.user.id, {
      matching_data: matchingData as unknown as ProfileMatchingData,
    });
    if (saveError) {
      setError(saveError);
      setSaving(false);
      return;
    }
    await refreshProfile();
    setSaving(false);
    router.replace('/(tabs)/accueil');
  };

  const select = (optionIndex: number) => {
    if (saving) return;
    const next = { ...choices, [step.id]: optionIndex };
    setChoices(next);
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    advanceTimer.current = setTimeout(() => {
      if (isLast) {
        finish(next);
      } else {
        setDirection('forward');
        setStepIndex((i) => i + 1);
      }
    }, AUTO_ADVANCE_MS);
  };

  const goBack = () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    if (stepIndex > 0) {
      setDirection('back');
      setStepIndex((i) => i - 1);
    } else if (router.canGoBack()) {
      router.back();
    }
  };

  const selected = choices[step.id];

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Header : retour + progression X/17 + barre fine mint */}
      <View style={styles.header}>
        <Pressable onPress={goBack} hitSlop={12} style={styles.back}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <View style={styles.progressWrap}>
          <ProgressBar progress={(stepIndex + 1) / QUIZ_TOTAL_STEPS} height={4} />
        </View>
        <Text style={styles.counter}>
          {stepIndex + 1}/{QUIZ_TOTAL_STEPS}
        </Text>
      </View>

      <Animated.View
        key={step.id}
        entering={direction === 'forward' ? SlideInRight.duration(240) : SlideInLeft.duration(240)}
        style={styles.body}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {step.isDealbreaker ? (
            <Text style={styles.kicker}>Dernière ligne droite</Text>
          ) : null}
          <Text style={styles.question}>{step.question}</Text>

          <View style={styles.options}>
            {step.options.map((option, i) => {
              const isSelected = selected === i;
              return (
                <Pressable
                  key={option}
                  onPress={() => select(i)}
                  style={[styles.option, isSelected && styles.optionSelected]}
                >
                  <Text
                    style={[styles.optionText, isSelected && styles.optionTextSelected]}
                  >
                    {option}
                  </Text>
                  {isSelected ? (
                    <Ionicons name="checkmark-circle" size={20} color={colors.mint} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}
          {saving ? <Text style={styles.saving}>Calcul de tes scores…</Text> : null}
        </ScrollView>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  back: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressWrap: {
    flex: 1,
  },
  counter: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.textSecondary,
    minWidth: 42,
    textAlign: 'right',
  },
  body: {
    flex: 1,
  },
  scroll: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  kicker: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.mint,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: -spacing.sm,
  },
  question: {
    fontFamily: fonts.bold,
    fontSize: 26,
    lineHeight: 34,
    color: colors.text,
  },
  options: {
    gap: spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.card,
    paddingHorizontal: spacing.md,
    paddingVertical: 18,
  },
  optionSelected: {
    backgroundColor: colors.mintGlow,
    borderColor: colors.mint,
  },
  optionText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 21,
    color: colors.text,
  },
  optionTextSelected: {
    color: colors.mint,
  },
  error: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.danger,
    textAlign: 'center',
  },
  saving: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
