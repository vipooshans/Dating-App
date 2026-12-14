import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';

/** Prompts the signed-in user to verify their email. Renders nothing once verified. */
export function VerifyEmailBanner() {
  const { user } = useAuth();
  if (!user || user.emailVerified) return null;

  return (
    <Pressable
      onPress={() => router.push('/verify-email')}
      accessibilityRole="button"
      accessibilityHint="Opens the email verification screen"
      style={({ pressed }) => [styles.root, pressed && styles.pressed]}>
      <Ionicons name="mail-unread-outline" size={22} color={Colors.warning} />
      <View style={styles.text}>
        <Text style={styles.title}>Verify your email</Text>
        <Text style={styles.body}>Enter the code we sent to {user.email}.</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={Colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(251,191,36,0.4)',
    backgroundColor: 'rgba(251,191,36,0.08)',
  },
  pressed: { opacity: 0.8 },
  text: { flex: 1, gap: 2 },
  title: { ...Typography.heading, fontSize: 16, color: Colors.text },
  body: { ...Typography.caption, color: Colors.textSecondary },
});
