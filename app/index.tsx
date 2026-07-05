import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import { isOnboarded, useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';

/** Splash logique : route vers auth, onboarding ou tabs selon l'état. */
export default function Index() {
  const { session, profile, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator color={colors.mint} size="large" />
      </View>
    );
  }

  if (!session) return <Redirect href="/(auth)/welcome" />;
  if (!isOnboarded(profile)) return <Redirect href="/(onboarding)/step1-type" />;
  return <Redirect href="/(tabs)/swipe" />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
