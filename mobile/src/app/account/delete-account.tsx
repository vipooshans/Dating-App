import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassCard } from '@/components/ui/glass-card';
import { FormScreen } from '@/components/ui/form-screen';
import { Notice } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { ApiError } from '@/services/api';

const CONSEQUENCES = [
  'Your profile disappears from LoveMap immediately',
  'Your saved location is erased right away',
  'You are signed out on every device',
  'Your photos, matches and messages are hidden from everyone now, then permanently erased',
];

export default function DeleteAccountScreen() {
  const { deleteAccount } = useAuth();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function confirm() {
    if (!password) {
      setError('Enter your password to confirm');
      return;
    }
    Alert.alert('Delete your account?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: submit },
    ]);
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(password);
      // Signed out: the route guard returns to the sign-in screen.
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
      setBusy(false);
    }
  }

  return (
    <FormScreen back title="Delete account" subtitle="We're sorry to see you go.">
      <GlassCard>
        {CONSEQUENCES.map((line) => (
          <View key={line} style={styles.item}>
            <Ionicons name="close-circle" size={18} color={Colors.danger} />
            <Text style={styles.itemText}>{line}</Text>
          </View>
        ))}
      </GlassCard>
      <Notice tone="info" message="Safety reports you made or received are kept, without your name, to protect other members." />
      <TextField
        label="Password"
        password
        value={password}
        onChangeText={setPassword}
        error={error ?? undefined}
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
      />
      <Pressable
        onPress={confirm}
        disabled={busy}
        accessibilityRole="button"
        accessibilityState={{ disabled: busy, busy }}
        style={({ pressed }) => [styles.danger, (pressed || busy) && styles.dim]}>
        <Text style={styles.dangerText}>{busy ? 'Deleting…' : 'Delete my account'}</Text>
      </Pressable>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  itemText: { ...Typography.body, color: Colors.textSecondary, flex: 1 },
  danger: {
    minHeight: 52,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.danger,
    backgroundColor: 'rgba(248,113,113,0.12)',
  },
  dangerText: { color: Colors.danger, fontSize: 16, fontWeight: '700' },
  dim: { opacity: 0.6 },
});
