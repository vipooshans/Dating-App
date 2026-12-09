import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
const startedAt = new Date();
async function checkDatabase() {
    const started = Date.now();
    try {
        const rows = await prisma.$queryRaw `SELECT postgis_lib_version() AS version`;
        return { database: 'ok', postgis: rows[0]?.version, databaseLatencyMs: Date.now() - started };
    }
    catch {
        return { database: 'error' };
    }
}
/** Liveness + database readiness. Responds 503 when the database is unreachable. */
export const getHealth = async (_req, res) => {
    const db = await checkDatabase();
    const body = {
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
//# sourceMappingURL=health.controller.js.map