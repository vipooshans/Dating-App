import 'dotenv/config';

import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
  // PostGIS creates `spatial_ref_sys` in the public schema. Marking it external stops
  // Prisma from generating migrations that would try to drop or alter it.
  experimental: {
    externalTables: true,
  },
  tables: {
    external: ['public.spatial_ref_sys'],
  },
});
