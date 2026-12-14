import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GradientBackground } from '@/components/ui/gradient-background';
import { Colors, Spacing, Typography } from '@/constants/theme';

type Props = PropsWithChildren<{
  title: string;
  subtitle?: string;
  /** Show a back button (stack screens). */
  back?: boolean;
  /** Content above the title, e.g. the brand mark. */
  header?: ReactNode;
}>;

/** Keyboard-aware scrolling layout for forms. */
export function FormScreen({ title, subtitle, back, header, children }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <GradientBackground>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + Spacing.lg, paddingBottom: insets.bottom + Spacing.xxxl },
          ]}>
          {back ? (
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={styles.back}>
              <Ionicons name="chevron-back" size={26} color={Colors.text} />
            </Pressable>
          ) : null}
          {header}
          <View style={styles.titles}>
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.xl, gap: Spacing.lg, flexGrow: 1 },
  back: { alignSelf: 'flex-start', marginLeft: -Spacing.sm, padding: Spacing.xs },
  titles: { gap: Spacing.xs, marginBottom: Spacing.sm },
  title: { ...Typography.title, color: Colors.text },
  subtitle: { ...Typography.body, color: Colors.textSecondary },
});
