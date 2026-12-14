import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing, Typography } from '@/constants/theme';

const TONES = {
  error: { color: Colors.danger, icon: 'alert-circle' },
  success: { color: Colors.success, icon: 'checkmark-circle' },
  info: { color: Colors.cyan, icon: 'information-circle' },
} as const;

/** Inline message box for form results. */
export function Notice({ tone, message }: { tone: keyof typeof TONES; message: string }) {
  const { color, icon } = TONES[tone];
  return (
    <View
      style={[styles.root, { borderColor: color }]}
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite">
      <Ionicons name={icon} size={18} color={color} />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.sm,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  text: { ...Typography.body, color: Colors.text, flex: 1 },
});
