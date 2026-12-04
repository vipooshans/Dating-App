import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Gradients, Radius, Spacing } from '@/constants/theme';

type Props = {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
};

/** Glowing gradient call-to-action. */
export function NeonButton({ title, onPress, variant = 'primary', loading, disabled }: Props) {
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.wrapper,
        variant === 'primary' && styles.glow,
        pressed && styles.pressed,
        inactive && styles.inactive,
      ]}>
      {variant === 'primary' ? (
        <LinearGradient
          colors={Gradients.primary}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.inner}>
          <Label title={title} loading={loading} />
        </LinearGradient>
      ) : (
        <View style={[styles.inner, styles.ghost]}>
          <Label title={title} loading={loading} />
        </View>
      )}
    </Pressable>
  );
}

function Label({ title, loading }: { title: string; loading?: boolean }) {
  return loading ? (
    <ActivityIndicator color={Colors.text} />
  ) : (
    <Text style={styles.label}>{title}</Text>
  );
}

const styles = StyleSheet.create({
  wrapper: { borderRadius: Radius.pill },
  glow: {
    shadowColor: Colors.purple,
    shadowOpacity: 0.6,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  inner: {
    minHeight: 52,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghost: { borderWidth: 1, borderColor: Colors.surfaceBorder, backgroundColor: 'rgba(168,85,247,0.08)' },
  label: { color: Colors.text, fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },
  pressed: { transform: [{ scale: 0.97 }], opacity: 0.9 },
  inactive: { opacity: 0.5 },
});
