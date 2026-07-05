import React, { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Card from '@/components/ui/Card';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { useAuth } from '@/lib/auth';
import {
  hasPushSubscription,
  registerForPushNotifications,
  unregisterPushNotifications,
} from '@/lib/notifications';
import { supabase } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';

export default function ParametresScreen() {
  const router = useRouter();
  const { session, profile, refreshProfile } = useAuth();
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(true);
  const [modeBusy, setModeBusy] = useState(false);

  const isLoueur = profile?.role === 'loueur';

  const toggleMode = async (value: boolean) => {
    if (!session || modeBusy) return;
    setModeBusy(true);
    // Même colonne que le toggle du site web (profiles.role).
    const { error } = await supabase
      .from('profiles')
      .update({ role: value ? 'loueur' : 'locataire' })
      .eq('id', session.user.id);
    if (error) {
      Alert.alert('Erreur', `Changement de mode impossible : ${error.message}`);
    } else {
      // refreshProfile met à jour le contexte : les tabs se reconfigurent
      // immédiatement. On atterrit sur le dashboard, qui suit le nouveau mode.
      await refreshProfile();
      router.replace('/(tabs)/accueil');
    }
    setModeBusy(false);
  };

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    hasPushSubscription(session.user.id).then((enabled) => {
      if (cancelled) return;
      setPushEnabled(enabled);
      setPushBusy(false);
    });
    return () => {
      cancelled = true;
    };
  }, [session]);

  const togglePush = async (value: boolean) => {
    if (!session || pushBusy) return;
    setPushBusy(true);
    setPushEnabled(value);
    try {
      if (value) {
        const token = await registerForPushNotifications(session.user.id);
        if (!token) {
          setPushEnabled(false);
          Alert.alert(
            'Notifications refusées',
            'Active les notifications pour ISALY dans les réglages de ton téléphone.'
          );
        }
      } else {
        await unregisterPushNotifications(session.user.id);
      }
    } catch {
      setPushEnabled(!value);
    } finally {
      setPushBusy(false);
    }
  };

  const deleteAccount = () => {
    Alert.alert(
      'Supprimer mon compte',
      'Cette action est définitive : ton profil, tes matchs et tes conversations seront supprimés. Confirmer ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            // La suppression effective est gérée côté serveur (RGPD) ;
            // on notifie l'API du site puis on déconnecte.
            try {
              const { data } = await supabase.auth.getSession();
              const token = data.session?.access_token;
              if (token) {
                await fetch('https://isaly.fr/api/account/delete', {
                  method: 'DELETE',
                  headers: { Authorization: `Bearer ${token}` },
                });
              }
            } finally {
              supabase.auth.signOut();
            }
          },
        },
      ]
    );
  };

  const links: Array<{ label: string; url: string }> = [
    { label: "Conditions d'utilisation", url: 'https://isaly.fr/cgu' },
    { label: 'Politique de confidentialité', url: 'https://isaly.fr/confidentialite' },
    { label: 'Nous contacter', url: 'mailto:contact@isaly.fr' },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="Paramètres" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionTitle}>Mode</Text>
        <Card style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="business-outline" size={20} color={colors.textSecondary} />
            <Text style={styles.rowLabel}>Passer en mode loueur</Text>
            <Switch
              value={isLoueur}
              onValueChange={toggleMode}
              disabled={modeBusy}
              trackColor={{ false: colors.cardBorder, true: colors.mintDark }}
              thumbColor={isLoueur ? colors.mint : colors.textSecondary}
            />
          </View>
          <Text style={styles.hint}>
            {isLoueur
              ? 'Tu gères tes biens et tes annonces. Repasse en locataire pour retrouver ton bail.'
              : 'Active ce mode pour gérer tes biens et tes annonces de colocation.'}
          </Text>
        </Card>

        <Text style={styles.sectionTitle}>Notifications</Text>
        <Card style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="notifications-outline" size={20} color={colors.textSecondary} />
            <Text style={styles.rowLabel}>Notifications push</Text>
            <Switch
              value={pushEnabled}
              onValueChange={togglePush}
              disabled={pushBusy}
              trackColor={{ false: colors.cardBorder, true: colors.mintDark }}
              thumbColor={pushEnabled ? colors.mint : colors.textSecondary}
            />
          </View>
          <Text style={styles.hint}>
            Sois prévenu de tes nouveaux matchs et messages, même app fermée.
          </Text>
        </Card>

        <Text style={styles.sectionTitle}>À propos</Text>
        <Card style={styles.linksCard}>
          {links.map((link, i) => (
            <Pressable
              key={link.label}
              onPress={() => Linking.openURL(link.url)}
              style={({ pressed }) => [
                styles.linkRow,
                i < links.length - 1 && styles.linkDivider,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.rowLabel}>{link.label}</Text>
              <Ionicons name="open-outline" size={16} color={colors.textMuted} />
            </Pressable>
          ))}
        </Card>

        <Text style={styles.sectionTitle}>Compte</Text>
        <Card style={styles.card}>
          <Pressable onPress={deleteAccount} style={styles.row}>
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
            <Text style={[styles.rowLabel, styles.danger]}>Supprimer mon compte</Text>
          </Pressable>
        </Card>

        <Text style={styles.version}>ISALY mobile · v1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  sectionTitle: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: spacing.sm,
  },
  card: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowLabel: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.text,
  },
  hint: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  linksCard: {
    padding: 0,
    overflow: 'hidden',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 16,
  },
  linkDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  pressed: {
    backgroundColor: colors.card,
  },
  danger: {
    color: colors.danger,
  },
  version: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.md,
  },
});
