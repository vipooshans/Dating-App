import { LinearGradient } from 'expo-linear-gradient';
import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Gradients } from '@/constants/theme';

/** Full-screen dark backdrop with two soft neon glows. */
export function GradientBackground({ children }: PropsWithChildren) {
  return (
    <View style={styles.root}>
      <LinearGradient colors={Gradients.backdrop} style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={[styles.glow, styles.glowPurple]} />
      <View pointerEvents="none" style={[styles.glow, styles.glowCyan]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  glow: { position: 'absolute', width: 320, height: 320, borderRadius: 160, opacity: 0.18 },
  glowPurple: { top: -120, right: -100, backgroundColor: Colors.purple },
  glowCyan: { bottom: 40, left: -160, backgroundColor: Colors.cyan, opacity: 0.08 },
});
