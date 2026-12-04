import { env } from '../config/env.js';
const startedAt = new Date();
export const getHealth = (_req, res) => {
    const body = {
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
//# sourceMappingURL=health.controller.js.map