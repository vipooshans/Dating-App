import { useCallback, useEffect, useState } from 'react';

import { ApiError, api } from '@/services/api';
import type { HealthResponse } from '@/types/api';

type HealthState =
  | { status: 'loading' }
  | { status: 'online'; data: HealthResponse; latencyMs: number }
  | { status: 'offline'; error: string };

/** Pings GET /api/health and reports real connectivity + round-trip latency. */
export function useApiHealth() {
  const [state, setState] = useState<HealthState>({ status: 'loading' });

  const check = useCallback(async () => {
    setState({ status: 'loading' });
    const started = Date.now();
    try {
      const data = await api.health();
      setState({ status: 'online', data, latencyMs: Date.now() - started });
    } catch (err) {
      setState({
        status: 'offline',
        error: err instanceof ApiError ? err.message : 'Unexpected error',
      });
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  return { state, refresh: check };
}
