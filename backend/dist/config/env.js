import 'dotenv/config';
import { z } from 'zod';
/**
 * All runtime configuration is read from environment variables and validated once
 * at startup. The process refuses to boot with an invalid configuration instead of
 * failing later at request time.
 */
const EnvSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    HOST: z.string().default('0.0.0.0'),
    LOG_LEVEL: z
        .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
        .default('info'),
    /** Comma-separated list of allowed browser origins (admin dashboard). Mobile apps send no Origin. */
    CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:8081'),
    /** Requests per IP per minute across the whole API (fine-grained limits are added per route later). */
    RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(120),
    /** Set when running behind a reverse proxy / load balancer so client IPs are correct. */
    TRUST_PROXY: z
        .enum(['true', 'false'])
        .default('false')
        .transform((v) => v === 'true'),
    /** PostgreSQL + PostGIS connection string. */
    DATABASE_URL: z
        .string()
        .regex(/^postgres(ql)?:\/\//, 'DATABASE_URL must be a postgresql:// connection string'),
    DATABASE_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(10),
});
function loadEnv() {
    const parsed = EnvSchema.safeParse(process.env);
    if (!parsed.success) {
        // Logger depends on env, so use console here.
        console.error('❌ Invalid environment configuration:');
        console.error(z.prettifyError(parsed.error));
        process.exit(1);
    }
    return parsed.data;
}
export const env = loadEnv();
export const corsOrigins = env.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
//# sourceMappingURL=env.js.map