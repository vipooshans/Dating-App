import type { PropsWithChildren, ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GradientBackground } from '@/components/ui/gradient-background';
import { Colors, Spacing, Typography } from '@/constants/theme';

type Props = PropsWithChildren<{
  title: string;
  subtitle?: string;
  /** Optional element shown at the right of the header (e.g. a filter button). */
  headerRight?: ReactNode;
}>;

/** Standard tab screen: gradient backdrop, safe-area aware header, scrollable content. */
export function Screen({ title, subtitle, headerRight, children }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <GradientBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.lg, paddingBottom: Spacing.xxxl },
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          {headerRight}
        </View>
        {children}
      </ScrollView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.lg, gap: Spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm },
  headerText: { flex: 1, gap: Spacing.xs },
  title: { ...Typography.title, color: Colors.text },
  subtitle: { ...Typography.body, color: Colors.textSecondary },
});
