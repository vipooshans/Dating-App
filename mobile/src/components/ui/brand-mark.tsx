import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Config } from '@/constants/config';
import { Colors, Gradients, Spacing, Typography } from '@/constants/theme';

/** Animated LoveMap logo: pulsing neon heart-pin plus wordmark and tagline. */
export function BrandMark() {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [pulse]);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.25 + pulse.value * 0.35,
    transform: [{ scale: 1 + pulse.value * 0.18 }],
  }));

  return (
    <View style={styles.root}>
      <View style={styles.logoWrap}>
        <Animated.View style={[styles.halo, haloStyle]} />
        <LinearGradient
          colors={Gradients.primary}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.logo}>
          <Ionicons name="location" size={34} color={Colors.text} />
          <Ionicons name="heart" size={13} color={Colors.pink} style={styles.heart} />
        </LinearGradient>
      </View>
      <Text style={styles.wordmark}>
        Love<Text style={{ color: Colors.cyan }}>Map</Text>
      </Text>
      <Text style={styles.tagline}>{Config.tagline}</Text>
    </View>
  );
}

const LOGO = 72;

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.lg },
  logoWrap: { width: LOGO, height: LOGO, alignItems: 'center', justifyContent: 'center' },
  halo: {
    position: 'absolute',
    width: LOGO + 28,
    height: LOGO + 28,
    borderRadius: (LOGO + 28) / 2,
    backgroundColor: Colors.purple,
  },
  logo: {
    width: LOGO,
    height: LOGO,
    borderRadius: LOGO / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heart: { position: 'absolute', top: 22 },
  wordmark: { ...Typography.display, color: Colors.text, marginTop: Spacing.sm },
  tagline: { ...Typography.caption, color: Colors.textSecondary, textAlign: 'center' },
});
