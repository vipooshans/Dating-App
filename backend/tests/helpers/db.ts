import { prisma } from '../../src/config/database.js';
import type { Gender } from '../../src/generated/prisma/client.js';

/** Removes all user data (cascades to every user-owned table). Test database only. */
export async function resetDatabase() {
  if (!process.env.DATABASE_URL?.includes('_test')) {
    throw new Error('resetDatabase() called outside the test database');
  }
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "User", "Interest", "Event" CASCADE');
}

let counter = 0;

export async function createUser(overrides: {
  status?: 'ACTIVE' | 'PENDING_PROFILE' | 'SUSPENDED';
  gender?: Gender;
  dateOfBirth?: Date;
} = {}) {
  counter += 1;
  return prisma.user.create({
    data: {
      email: `user${counter}-${Date.now()}@test.lovemap.local`,
      passwordHash: 'not-a-real-hash',
      fullName: `Test User ${counter}`,
      displayName: `Tester${counter}`,
      dateOfBirth: overrides.dateOfBirth ?? new Date('1998-05-20'),
      gender: overrides.gender ?? 'WOMAN',
      status: overrides.status ?? 'ACTIVE',
    },
  });
}
