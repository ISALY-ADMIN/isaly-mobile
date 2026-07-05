import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView } from 'react-native';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { frError, supabase } from '@/lib/supabase';
import { colors, fonts, spacing } from '@/lib/theme';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleReset = async () => {
    if (!email.trim()) {
      setError('Renseigne ton adresse email.');
      return;
    }
    setError(null);
    setLoading(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: 'https://isaly.fr/reset-password',
    });
    setLoading(false);
    if (resetError) {
      setError(frError(resetError.message));
    } else {
      setSent(true);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader title="Mot de passe oublié" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {sent ? (
          <>
            <Text style={styles.emoji}>📬</Text>
            <Text style={styles.sentTitle}>Email envoyé !</Text>
            <Text style={styles.sentText}>
              Si un compte existe avec cette adresse, tu recevras un lien pour réinitialiser
              ton mot de passe.
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.description}>
              Entre ton adresse email et on t'enverra un lien de réinitialisation.
            </Text>
            <Input
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="toi@exemple.fr"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button title="Envoyer le lien" onPress={handleReset} loading={loading} />
          </>
        )}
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
    gap: spacing.md,
  },
  description: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  error: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.danger,
  },
  emoji: {
    fontSize: 48,
    textAlign: 'center',
    marginTop: spacing.xl,
  },
  sentTitle: {
    fontFamily: fonts.semibold,
    fontSize: 20,
    color: colors.text,
    textAlign: 'center',
  },
  sentText: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
