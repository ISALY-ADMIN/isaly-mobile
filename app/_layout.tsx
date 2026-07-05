import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  useFonts,
} from '@expo-google-fonts/outfit';
import { AuthProvider, isOnboarded, useAuth } from '@/lib/auth';
import { createSessionFromUrl } from '@/lib/supabase';
import { colors } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, profile, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  // Retour OAuth (Google) : quand l'app est rouverte via le deep link
  // isaly://google-auth ou exp://…/--/google-auth, on crée la session à
  // partir des paramètres de l'URL. onAuthStateChange met ensuite à jour
  // le contexte et la redirection ci-dessous fait le reste.
  const url = Linking.useURL();
  useEffect(() => {
    if (url && /[?#&](code|access_token)=/.test(url)) {
      createSessionFromUrl(url).catch((e) =>
        console.warn('[ISALY] Retour OAuth invalide :', e)
      );
    }
  }, [url]);

  useEffect(() => {
    if (loading) return;
    const inAuth = segments[0] === '(auth)';
    const inOnboarding = segments[0] === '(onboarding)';

    if (!session) {
      if (!inAuth) router.replace('/(auth)/welcome');
      return;
    }
    if (!isOnboarded(profile)) {
      // Utilisateur connecté mais onboarding incomplet : on l'y envoie,
      // sans jamais l'en sortir de force tant qu'il n'a pas fini (step5 redirige).
      if (!inOnboarding) router.replace('/(onboarding)/step1-type');
      return;
    }
    // Atterrissage sur le dashboard bento, quel que soit le mode.
    if (inAuth) router.replace('/(tabs)/accueil');
  }, [loading, session, profile, segments, router]);

  return <>{children}</>;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <AuthProvider>
          <AuthGate>
            <StatusBar style="light" backgroundColor={colors.bg} />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.bg },
                animation: 'fade',
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(onboarding)" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen
                name="chat/[id]"
                options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
              />
              <Stack.Screen name="annonce/[id]" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen
                name="profil-public/[id]"
                options={{ animation: 'slide_from_right' }}
              />
              <Stack.Screen name="favoris" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="ma-maison" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="parrainage" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="parametres" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="dossier" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen
                name="questionnaire"
                options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
              />
              <Stack.Screen
                name="annonce-form"
                options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
              />
            </Stack>
          </AuthGate>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
});
