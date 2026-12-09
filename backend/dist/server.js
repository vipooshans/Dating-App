import { createServer } from 'node:http';
import { createApp } from './app.js';
import { disconnectDatabase, prisma } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
const app = createApp();
// A raw HTTP server is used so Socket.IO can attach to it in PHASE 8.
const server = createServer(app);
async function start() {
    try {
        await prisma.$queryRaw `SELECT 1`;
        logger.info('🗄️  Connected to PostgreSQL');
    }
    catch (err) {
        // Keep serving: /api/health reports the outage (503) instead of the process crash-looping.
        logger.error({ err }, 'Database unreachable at startup — check DATABASE_URL and that PostgreSQL is running');
    }
    server.listen(env.PORT, env.HOST, () => {
        logger.info(`❤️  LoveMap API listening on http://${env.HOST}:${env.PORT} (${env.NODE_ENV})`);
    });
}
function shutdown(signal) {
    logger.info(`${signal} received, shutting down gracefully`);
    server.close(async (err) => {
        await disconnectDatabase().catch(() => { });
        if (err) {
            logger.error({ err }, 'Error during shutdown');
            process.exit(1);
        }
        process.exit(0);
    });
    // Force-exit if connections refuse to close.
    setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
    logger.error({ reason }, 'Unhandled promise rejection');
});
void start();
//# sourceMappingURL=server.js.map