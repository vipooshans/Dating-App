import type { RequestHandler } from 'express';

import { env } from '../config/env.js';

const startedAt = new Date();

export interface HealthResponse {
  status: 'ok';
  service: 'lovemap-api';
  version: string;
  environment: string;
  uptimeSeconds: number;
  startedAt: string;
  timestamp: string;
  /** Database connectivity is reported from PHASE 2 onwards. */
  database: 'not_configured';
}

export const getHealth: RequestHandler = (_req, res) => {
  const body: HealthResponse = {
    status: 'ok',
    service: 'lovemap-api',
    version: process.env.npm_package_version ?? '0.1.0',
    environment: env.NODE_ENV,
    uptimeSeconds: Math.round(process.uptime()),
    startedAt: startedAt.toISOString(),
    timestamp: new Date().toISOString(),
    database: 'not_configured',
  };
  res.json(body);
};
