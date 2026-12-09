import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../generated/prisma/client.js';
import { env } from './env.js';

/**
 * Single shared Prisma client (Prisma 7 uses the `pg` driver through an adapter).
 * Import `prisma` everywhere instead of constructing new clients.
 */
const adapter = new PrismaPg({ connectionString: env.DATABASE_URL, max: env.DATABASE_POOL_SIZE });

export const prisma = new PrismaClient({
  adapter,
  log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

export async function disconnectDatabase() {
  await prisma.$disconnect();
}
