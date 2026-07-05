import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import ProgressBar from '@/components/ui/ProgressBar';
import { colors, fonts, spacing } from '@/lib/theme';

const STEPS = ['step1-type', 'step2-city', 'step3-budget', 'step4-lifestyle', 'step5-photo'];

export default function OnboardingLayout() {
  const pathname = usePathname();
  const stepIndex = Math.max(
    STEPS.findIndex((s) => pathname.includes(s)),
    0
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.progressBlock}>
        <View style={styles.progressHeader}>
          <Text style={styles.logo}>ISALY</Text>
          <Text style={styles.stepCounter}>
            {stepIndex + 1}/{STEPS.length}
          </Text>
        </View>
        <ProgressBar progress={(stepIndex + 1) / STEPS.length} />
      </View>

      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: 'slide_from_right',
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  progressBlock: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logo: {
    fontFamily: fonts.bold,
    fontSize: 14,
    letterSpacing: 4,
    color: colors.mint,
  },
  stepCounter: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textSecondary,
  },
});
