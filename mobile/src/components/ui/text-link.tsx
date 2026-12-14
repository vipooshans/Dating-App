import { Pressable, StyleSheet, Text } from 'react-native';

import { Colors, Spacing, Typography } from '@/constants/theme';

/** Tappable inline text, e.g. "Forgot password?". */
export function TextLink({ title, onPress, disabled }: { title: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="link"
      style={({ pressed }) => [styles.root, (pressed || disabled) && styles.dim]}>
      <Text style={styles.text}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { paddingVertical: Spacing.xs },
  dim: { opacity: 0.5 },
  text: { ...Typography.caption, fontSize: 14, color: Colors.cyan, fontWeight: '600' },
});
