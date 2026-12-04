import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard } from '@/components/ui/glass-card';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';

type Props = {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  /** Development phase that delivers this screen's functionality. */
  phase: number;
  features: string[];
};

/**
 * Shows, honestly, that a section is not functional yet and what it will contain.
 * Replaced by the real screen content in the listed phase.
 */
export function PhaseRoadmapCard({ icon, title, phase, features }: Props) {
  return (
    <GlassCard>
      <View style={styles.header}>
        <View style={styles.iconWrap}>
          <Ionicons name={icon} size={22} color={Colors.purple} />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.badge}>Not available yet · arrives in Phase {phase}</Text>
        </View>
      </View>
      <View style={styles.list}>
        {features.map((f) => (
          <View key={f} style={styles.item}>
            <Ionicons name="ellipse-outline" size={10} color={Colors.textMuted} />
            <Text style={styles.itemText}>{f}</Text>
          </View>
        ))}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: 'rgba(168,85,247,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { flex: 1, gap: 2 },
  title: { ...Typography.heading, color: Colors.text },
  badge: { ...Typography.caption, color: Colors.warning },
  list: { gap: Spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  itemText: { ...Typography.body, color: Colors.textSecondary, flex: 1 },
});
