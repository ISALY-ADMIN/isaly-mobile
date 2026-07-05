import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { useAuth } from '@/lib/auth';
import { saveProfile } from '@/lib/supabase';
import { colors, fonts, radius, spacing } from '@/lib/theme';

const CITIES = [
  'Paris',
  'Lyon',
  'Marseille',
  'Toulouse',
  'Bordeaux',
  'Lille',
  'Nantes',
  'Montpellier',
  'Strasbourg',
  'Rennes',
  'Nice',
  'Grenoble',
  'Rouen',
  'Angers',
  'Dijon',
];

export default function Step2City() {
  const router = useRouter();
  const { session } = useAuth();
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CITIES;
    return CITIES.filter((c) => c.toLowerCase().startsWith(q));
  }, [query]);

  const handleNext = async (city: string) => {
    if (!city.trim() || !session) return;
    setError(null);
    setSaving(true);
    const saveError = await saveProfile(session.user.id, { city: city.trim() });
    setSaving(false);
    if (saveError) {
      setError(saveError);
      return;
    }
    router.push('/(onboarding)/step3-budget');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Dans quelle ville ?</Text>
      <Text style={styles.subtitle}>La ville où tu cherches (ou proposes) une coloc.</Text>

      <Input
        value={query}
        onChangeText={setQuery}
        placeholder="Tape ta ville…"
        autoCapitalize="words"
        autoFocus
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <FlatList
        data={suggestions}
        keyExtractor={(item) => item}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <Pressable
            onPress={() => handleNext(item)}
            style={({ pressed }) => [styles.cityRow, pressed && styles.cityRowPressed]}
          >
            <Text style={styles.cityText}>📍 {item}</Text>
          </Pressable>
        )}
        ListEmptyComponent={
          <Text style={styles.emptyHint}>
            Ville non listée ? Valide avec le bouton ci-dessous.
          </Text>
        }
        style={styles.list}
      />

      <Button
        title="Continuer"
        onPress={() => handleNext(query)}
        loading={saving}
        disabled={!query.trim()}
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
    color: colors.textSecondary,
  },
  list: {
    flex: 1,
  },
  cityRow: {
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
    borderRadius: radius.button,
  },
  cityRowPressed: {
    backgroundColor: colors.card,
  },
  cityText: {
    fontFamily: fonts.medium,
    fontSize: 16,
    color: colors.text,
  },
  emptyHint: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textMuted,
    padding: spacing.md,
  },
  error: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.danger,
  },
});
