import { useCallback, useEffect, useState } from 'react';

import { ApiError, api } from '@/services/api';
import type { HealthResponse } from '@/types/api';

type HealthState =
  | { status: 'loading' }
  | { status: 'online'; data: HealthResponse; latencyMs: number }
  | { status: 'offline'; error: string };

async function probe(): Promise<HealthState> {
  const started = Date.now();
  try {
    const data = await api.health();
    return { status: 'online', data, latencyMs: Date.now() - started };
  } catch (err) {
    return { status: 'offline', error: err instanceof ApiError ? err.message : 'Unexpected error' };
  }
}

/** Pings GET /api/health and reports real connectivity + round-trip latency. */
export function useApiHealth() {
  const [state, setState] = useState<HealthState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    probe().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = useCallback(async () => {
    setState({ status: 'loading' });
    setState(await probe());
  }, []);

  return { state, refresh };
}
