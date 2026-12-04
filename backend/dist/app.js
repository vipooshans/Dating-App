import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { corsOrigins, env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { apiRouter } from './routes/index.js';
import { logger } from './utils/logger.js';
/**
 * Builds the Express application without starting a server, so tests can
 * exercise it in-process with supertest.
 */
export function createApp() {
    const app = express();
    app.disable('x-powered-by');
    if (env.TRUST_PROXY)
        app.set('trust proxy', 1);
    app.use(pinoHttp({
        logger,
        genReqId: (req, res) => {
            const incoming = req.headers['x-request-id'];
            const id = typeof incoming === 'string' && incoming.length <= 64 ? incoming : randomUUID();
            res.setHeader('x-request-id', id);
            return id;
        },
        autoLogging: env.NODE_ENV !== 'test',
    }));
    app.use(helmet());
    app.use(cors({
        // Native mobile clients send no Origin header and are allowed; browsers must be allow-listed.
        origin: (origin, cb) => cb(null, !origin || corsOrigins.includes(origin)),
        credentials: true,
    }));
    app.use(rateLimit({
        windowMs: 60_000,
        limit: env.RATE_LIMIT_PER_MINUTE,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { error: { code: 'RATE_LIMITED', message: 'Too many requests, slow down.' } },
    }));
    app.use(express.json({ limit: '100kb' }));
    app.use('/api', apiRouter);
    app.use(notFoundHandler);
    app.use(errorHandler);
    return app;
}
//# sourceMappingURL=app.js.map