import { createServer } from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
const app = createApp();
// A raw HTTP server is used so Socket.IO can attach to it in PHASE 8.
const server = createServer(app);
server.listen(env.PORT, env.HOST, () => {
    logger.info(`❤️  LoveMap API listening on http://${env.HOST}:${env.PORT} (${env.NODE_ENV})`);
});
function shutdown(signal) {
    logger.info(`${signal} received, shutting down gracefully`);
    server.close((err) => {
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
//# sourceMappingURL=server.js.map