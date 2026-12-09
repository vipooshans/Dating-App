import { StyleSheet, Text, View } from 'react-native';

import { GlassCard } from '@/components/ui/glass-card';
import { NeonButton } from '@/components/ui/neon-button';
import { Config } from '@/constants/config';
import { Colors, Spacing, Typography } from '@/constants/theme';
import { useApiHealth } from '@/hooks/use-api-health';

/** Live connectivity check against the real backend (GET /api/health). */
export function ServerStatusCard() {
  const { state, refresh } = useApiHealth();

  const dotColor =
    state.status === 'online' ? Colors.success : state.status === 'offline' ? Colors.danger : Colors.warning;
  const label =
    state.status === 'online' ? 'Connected' : state.status === 'offline' ? 'Offline' : 'Checking…';

  return (
    <GlassCard highlighted>
      <Text style={styles.overline}>Backend connection</Text>
      <View style={styles.row}>
        <View style={[styles.dot, { backgroundColor: dotColor, shadowColor: dotColor }]} />
        <Text style={styles.status}>{label}</Text>
        {state.status === 'online' ? <Text style={styles.meta}>{state.latencyMs} ms</Text> : null}
      </View>

      {state.status === 'online' ? (
        <Text style={styles.detail}>
          {state.data.service} v{state.data.version} · {state.data.environment} · up{' '}
          {state.data.uptimeSeconds}s
        </Text>
      ) : null}
      {state.status === 'online' ? (
        <Text style={[styles.detail, state.data.database !== 'ok' && styles.error]}>
          Database: {state.data.database === 'ok' ? `connected · PostGIS ${state.data.postgis}` : 'unreachable'}
        </Text>
      ) : null}
      {state.status === 'offline' ? <Text style={styles.error}>{state.error}</Text> : null}

      <Text style={styles.url} numberOfLines={1}>
        {Config.apiUrl}
      </Text>
      <NeonButton
        title="Check again"
        variant="ghost"
        loading={state.status === 'loading'}
        onPress={refresh}
      />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  overline: { ...Typography.overline, color: Colors.cyan },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5, shadowOpacity: 0.9, shadowRadius: 6, elevation: 4 },
  status: { ...Typography.heading, color: Colors.text, flex: 1 },
  meta: { ...Typography.caption, color: Colors.textSecondary },
  detail: { ...Typography.caption, color: Colors.textSecondary },
  error: { ...Typography.caption, color: Colors.danger },
  url: { ...Typography.caption, color: Colors.textMuted, fontFamily: 'monospace' },
});
