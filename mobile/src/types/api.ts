/** Mirrors backend/src/utils/http-error.ts → ApiErrorBody. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

/** Mirrors backend/src/controllers/health.controller.ts → HealthResponse. */
export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: 'lovemap-api';
  version: string;
  environment: string;
  uptimeSeconds: number;
  startedAt: string;
  timestamp: string;
  database: 'ok' | 'error';
  postgis?: string;
  databaseLatencyMs?: number;
}
