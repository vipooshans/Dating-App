import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { prisma } from '../src/config/database.js';
import { deleteUserLocation, findNearbyUsers, upsertUserLocation } from '../src/services/geo.service.js';
import { createUser, resetDatabase } from './helpers/db.js';

// Real places in Colombo, Sri Lanka.
const GALLE_FACE = { latitude: 6.9271, longitude: 79.8437 };
const COLOMBO_FORT = { latitude: 6.9344, longitude: 79.8428 }; // ~0.8 km from Galle Face
const MOUNT_LAVINIA = { latitude: 6.8389, longitude: 79.8653 }; // ~10 km
const KANDY = { latitude: 7.2906, longitude: 80.6337 }; // ~95 km

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('PostGIS', () => {
  it('has the extension installed', async () => {
    const [row] = await prisma.$queryRaw<{ v: string }[]>`SELECT postgis_lib_version() AS v`;
    expect(row?.v).toMatch(/^3\./);
  });
});

describe('geo.service', () => {
  it('finds users within a radius, nearest first, with correct distances', async () => {
    const viewer = await createUser();
    const near = await createUser();
    const mid = await createUser();
    const far = await createUser();
    await upsertUserLocation(viewer.id, GALLE_FACE);
    await upsertUserLocation(near.id, COLOMBO_FORT);
    await upsertUserLocation(mid.id, MOUNT_LAVINIA);
    await upsertUserLocation(far.id, KANDY);

    const within5km = await findNearbyUsers({ viewerId: viewer.id, center: GALLE_FACE, radiusMeters: 5_000 });
    expect(within5km.map((u) => u.userId)).toEqual([near.id]);
    expect(within5km[0]!.distanceMeters).toBeGreaterThan(700);
    expect(within5km[0]!.distanceMeters).toBeLessThan(900);

    const within25km = await findNearbyUsers({ viewerId: viewer.id, center: GALLE_FACE, radiusMeters: 25_000 });
    expect(within25km.map((u) => u.userId)).toEqual([near.id, mid.id]);
  });

  it('never returns the viewer themself', async () => {
    const viewer = await createUser();
    await upsertUserLocation(viewer.id, GALLE_FACE);
    const result = await findNearbyUsers({ viewerId: viewer.id, center: GALLE_FACE, radiusMeters: 1_000 });
    expect(result).toEqual([]);
  });

  it('excludes hidden locations, paused discovery and inactive accounts', async () => {
    const viewer = await createUser();
    const hidden = await createUser();
    const paused = await createUser();
    const pending = await createUser({ status: 'PENDING_PROFILE' });
    const visible = await createUser();
    for (const u of [hidden, paused, pending, visible]) await upsertUserLocation(u.id, COLOMBO_FORT);

    await prisma.userLocation.update({ where: { userId: hidden.id }, data: { isHidden: true } });
    await prisma.userPreference.create({ data: { userId: paused.id, interestedIn: ['MAN'], discoveryPaused: true } });

    const result = await findNearbyUsers({ viewerId: viewer.id, center: GALLE_FACE, radiusMeters: 5_000 });
    expect(result.map((u) => u.userId)).toEqual([visible.id]);
  });

  it('updates a location in place and deletes it on request', async () => {
    const viewer = await createUser();
    const other = await createUser();
    await upsertUserLocation(other.id, KANDY);
    await upsertUserLocation(other.id, COLOMBO_FORT); // moved

    expect(await prisma.userLocation.count({ where: { userId: other.id } })).toBe(1);
    expect(await findNearbyUsers({ viewerId: viewer.id, center: GALLE_FACE, radiusMeters: 5_000 })).toHaveLength(1);

    expect(await deleteUserLocation(other.id)).toBe(true);
    expect(await findNearbyUsers({ viewerId: viewer.id, center: GALLE_FACE, radiusMeters: 5_000 })).toHaveLength(0);
  });

  it('rejects invalid coordinates and radii', async () => {
    const u = await createUser();
    await expect(upsertUserLocation(u.id, { latitude: 91, longitude: 0 })).rejects.toThrow(RangeError);
    await expect(
      findNearbyUsers({ viewerId: u.id, center: GALLE_FACE, radiusMeters: 1_000_000 }),
    ).rejects.toThrow(RangeError);
  });
});

describe('database integrity rules', () => {
  it('rejects users under 18', async () => {
    const seventeen = new Date();
    seventeen.setFullYear(seventeen.getFullYear() - 17);
    await expect(createUser({ dateOfBirth: seventeen })).rejects.toThrow();
  });

  it('rejects duplicate emails', async () => {
    const a = await createUser();
    await expect(
      prisma.user.create({
        data: { ...a, id: undefined, createdAt: undefined, updatedAt: undefined },
      }),
    ).rejects.toThrow();
  });

  it('allows one swipe per pair and no self-likes', async () => {
    const a = await createUser();
    const b = await createUser();
    await prisma.like.create({ data: { fromUserId: a.id, toUserId: b.id, action: 'LIKE' } });
    await expect(
      prisma.like.create({ data: { fromUserId: a.id, toUserId: b.id, action: 'SUPER_LIKE' } }),
    ).rejects.toThrow();
    await expect(prisma.like.create({ data: { fromUserId: a.id, toUserId: a.id, action: 'LIKE' } })).rejects.toThrow();
  });

  it('stores matches as an ordered pair so duplicates are impossible', async () => {
    const a = await createUser();
    const b = await createUser();
    const [low, high] = [a.id, b.id].sort();
    await prisma.match.create({ data: { userAId: low!, userBId: high! } });
    // Reversed order violates the CHECK constraint.
    await expect(prisma.match.create({ data: { userAId: high!, userBId: low! } })).rejects.toThrow();
    // Same order violates the unique index.
    await expect(prisma.match.create({ data: { userAId: low!, userBId: high! } })).rejects.toThrow();
  });

  it('cascades user-owned data on purge but keeps safety reports', async () => {
    const a = await createUser();
    const b = await createUser();
    await upsertUserLocation(a.id, GALLE_FACE);
    await prisma.like.create({ data: { fromUserId: a.id, toUserId: b.id, action: 'LIKE' } });
    const report = await prisma.report.create({
      data: { reporterId: b.id, reportedUserId: a.id, reason: 'FAKE_PROFILE' },
    });

    await prisma.user.delete({ where: { id: a.id } });

    expect(await prisma.userLocation.count({ where: { userId: a.id } })).toBe(0);
    expect(await prisma.like.count({ where: { fromUserId: a.id } })).toBe(0);
    const kept = await prisma.report.findUniqueOrThrow({ where: { id: report.id } });
    expect(kept.reportedUserId).toBeNull();
    expect(kept.reporterId).toBe(b.id);
  });
});
