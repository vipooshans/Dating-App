import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import type { ComponentProps } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { PhaseRoadmapCard } from '@/components/phase-roadmap-card';
import { GlassCard } from '@/components/ui/glass-card';
import { Screen } from '@/components/ui/screen';
import { VerifyEmailBanner } from '@/components/verify-email-banner';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';

type IconName = ComponentProps<typeof Ionicons>['name'];

function Row({
  icon,
  label,
  onPress,
  danger,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const color = danger ? Colors.danger : Colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Ionicons name={icon} size={20} color={danger ? Colors.danger : Colors.purple} />
      <Text style={[styles.rowLabel, { color }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { user, signOut, signOutEverywhere } = useAuth();
  if (!user) return null;

  const go = (href: Href) => () => router.push(href);

  function confirmSignOutEverywhere() {
    Alert.alert('Sign out everywhere?', 'You will be signed out on all devices, including this one.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out everywhere',
        style: 'destructive',
        onPress: () =>
          signOutEverywhere().catch((err: unknown) =>
            Alert.alert('Could not sign out', err instanceof Error ? err.message : 'Try again.'),
          ),
      },
    ]);
  }

  return (
    <Screen title="Profile" subtitle="Your account, privacy and settings.">
      <VerifyEmailBanner />

      <GlassCard highlighted>
        <View style={styles.identity}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{user.displayName.slice(0, 1).toUpperCase()}</Text>
          </View>
          <View style={styles.identityText}>
            <Text style={styles.name}>{user.fullName}</Text>
            <Text style={styles.email}>{user.email}</Text>
            <View style={styles.badges}>
              <Text style={[styles.badge, user.emailVerified ? styles.badgeOk : styles.badgeWarn]}>
                {user.emailVerified ? 'Email verified' : 'Email not verified'}
              </Text>
              {user.status === 'PENDING_PROFILE' ? (
                <Text style={[styles.badge, styles.badgeWarn]}>Profile incomplete</Text>
              ) : null}
            </View>
          </View>
        </View>
      </GlassCard>

      <PhaseRoadmapCard
        icon="images"
        title="Your dating profile"
        phase={4}
        features={['Photos, bio and gender', 'Interests and hobbies', 'Who you want to meet']}
      />

      <GlassCard>
        <Text style={styles.section}>Security</Text>
        <Row icon="key-outline" label="Change password" onPress={go('/account/change-password')} />
        <Row icon="log-out-outline" label="Sign out" onPress={() => void signOut()} />
        <Row icon="phone-portrait-outline" label="Sign out on all devices" onPress={confirmSignOutEverywhere} />
      </GlassCard>

      <GlassCard>
        <Text style={styles.section}>Danger zone</Text>
        <Row icon="trash-outline" label="Delete account" onPress={go('/account/delete-account')} danger />
      </GlassCard>

      <PhaseRoadmapCard
        icon="diamond"
        title="LoveMap Premium"
        phase={10}
        features={['Advanced filters', 'Profile boost and travel mode', 'Premium badge']}
      />
    </Screen>
  );
}

const AVATAR = 60;

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    backgroundColor: 'rgba(168,85,247,0.25)',
    borderWidth: 1,
    borderColor: Colors.purple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...Typography.title, color: Colors.text },
  identityText: { flex: 1, gap: 2 },
  name: { ...Typography.heading, color: Colors.text },
  email: { ...Typography.caption, color: Colors.textSecondary },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginTop: Spacing.xs },
  badge: {
    ...Typography.caption,
    fontSize: 11,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  badgeOk: { color: Colors.success, backgroundColor: 'rgba(52,211,153,0.12)' },
  badgeWarn: { color: Colors.warning, backgroundColor: 'rgba(251,191,36,0.12)' },
  section: { ...Typography.overline, color: Colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm },
  rowLabel: { ...Typography.body, flex: 1 },
  pressed: { opacity: 0.6 },
});
