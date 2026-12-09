import type { RequestHandler } from 'express';

import { prisma } from '../config/database.js';
import { env } from '../config/env.js';

const startedAt = new Date();

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: 'lovemap-api';
  version: string;
  environment: string;
  uptimeSeconds: number;
  startedAt: string;
  timestamp: string;
  database: 'ok' | 'error';
  /** PostGIS version when the database is reachable. */
  postgis?: string;
  databaseLatencyMs?: number;
}

async function checkDatabase(): Promise<Pick<HealthResponse, 'database' | 'postgis' | 'databaseLatencyMs'>> {
  const started = Date.now();
  try {
    const rows = await prisma.$queryRaw<{ version: string }[]>`SELECT postgis_lib_version() AS version`;
    return { database: 'ok', postgis: rows[0]?.version, databaseLatencyMs: Date.now() - started };
  } catch {
    return { database: 'error' };
  }
}

/** Liveness + database readiness. Responds 503 when the database is unreachable. */
export const getHealth: RequestHandler = async (_req, res) => {
  const db = await checkDatabase();
  const body: HealthResponse = {
    status: db.database === 'ok' ? 'ok' : 'degraded',
    service: 'lovemap-api',
    version: process.env.npm_package_version ?? '0.1.0',
    environment: env.NODE_ENV,
    uptimeSeconds: Math.round(process.uptime()),
    startedAt: startedAt.toISOString(),
    timestamp: new Date().toISOString(),
    ...db,
  };
  res.status(body.status === 'ok' ? 200 : 503).json(body);
};
