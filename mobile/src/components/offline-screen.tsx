import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { GradientBackground } from '@/components/ui/gradient-background';
import { NeonButton } from '@/components/ui/neon-button';
import { Config } from '@/constants/config';
import { Colors, Spacing, Typography } from '@/constants/theme';

/** Shown at launch when a saved session exists but the server can't be reached to restore it. */
export function OfflineScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <GradientBackground>
      <View style={styles.root}>
        <Ionicons name="cloud-offline-outline" size={56} color={Colors.purple} />
        <Text style={styles.title} accessibilityRole="header">
          Can&apos;t reach LoveMap
        </Text>
        <Text style={styles.body}>{message}</Text>
        <Text style={styles.url}>{Config.apiUrl}</Text>
        <NeonButton title="Try again" onPress={onRetry} />
      </View>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', alignItems: 'stretch', padding: Spacing.xl, gap: Spacing.lg },
  title: { ...Typography.title, color: Colors.text, textAlign: 'center' },
  body: { ...Typography.body, color: Colors.textSecondary, textAlign: 'center' },
  url: { ...Typography.caption, color: Colors.textMuted, textAlign: 'center' },
});
