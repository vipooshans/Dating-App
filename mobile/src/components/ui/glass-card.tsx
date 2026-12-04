import { BlurView } from 'expo-blur';
import type { PropsWithChildren } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';

type Props = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  /** Neon border instead of the subtle default. */
  highlighted?: boolean;
}>;

/** Glassmorphism surface: translucent fill, backdrop blur and hairline border. */
export function GlassCard({ children, style, highlighted }: Props) {
  return (
    <View
      style={[
        styles.card,
        { borderColor: highlighted ? Colors.surfaceBorder : Colors.surfaceBorderMuted },
        style,
      ]}>
      <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
  },
  content: { padding: Spacing.lg, gap: Spacing.md },
});
