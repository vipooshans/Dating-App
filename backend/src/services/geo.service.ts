import { prisma } from '../config/database.js';

/**
 * PostGIS access for user locations. Prisma cannot read or write `geography` columns, so these
 * functions use parameterised raw SQL (tagged templates; never string concatenation).
 *
 * PRIVACY: `findNearbyUsers` returns distances only, never coordinates. Results must still be
 * bucketed or fuzzed (Phase 6) before they are sent to other users.
 */

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface NearbyUser {
  userId: string;
  distanceMeters: number;
}

export function assertValidCoordinates({ latitude, longitude }: Coordinates) {
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new RangeError('latitude must be between -90 and 90');
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new RangeError('longitude must be between -180 and 180');
  }
}

/** Creates or replaces the user's current location. */
export async function upsertUserLocation(
  userId: string,
  coords: Coordinates,
  accuracyMeters?: number | null,
): Promise<void> {
  assertValidCoordinates(coords);
  // ST_MakePoint takes (longitude, latitude).
  await prisma.$executeRaw`
    INSERT INTO "UserLocation" ("userId", "point", "accuracyMeters", "updatedAt")
    VALUES (
      ${userId}::uuid,
      ST_SetSRID(ST_MakePoint(${coords.longitude}, ${coords.latitude}), 4326)::geography,
      ${accuracyMeters ?? null},
      NOW()
    )
    ON CONFLICT ("userId") DO UPDATE
      SET "point" = EXCLUDED."point",
          "accuracyMeters" = EXCLUDED."accuracyMeters",
          "updatedAt" = NOW()`;
}

/** Permanently removes the user's stored location. */
export async function deleteUserLocation(userId: string): Promise<boolean> {
  const deleted = await prisma.userLocation.deleteMany({ where: { userId } });
  return deleted.count > 0;
}

/**
 * Users within `radiusMeters` of `center`, nearest first. ST_DWithin on geography uses the GiST
 * index. Excludes the viewer, hidden locations, paused discovery and non-active accounts.
 */
export async function findNearbyUsers(params: {
  viewerId: string;
  center: Coordinates;
  radiusMeters: number;
  limit?: number;
}): Promise<NearbyUser[]> {
  const { viewerId, center, radiusMeters } = params;
  assertValidCoordinates(center);
  if (!(radiusMeters > 0 && radiusMeters <= 500_000)) {
    throw new RangeError('radiusMeters must be between 0 and 500 km');
  }
  const limit = Math.min(Math.max(params.limit ?? 50, 1), 200);

  const rows = await prisma.$queryRaw<{ userId: string; distanceMeters: number }[]>`
    WITH origin AS (
      SELECT ST_SetSRID(ST_MakePoint(${center.longitude}, ${center.latitude}), 4326)::geography AS g
    )
    SELECT l."userId"::text AS "userId",
           ST_Distance(l."point", origin.g)::float8 AS "distanceMeters"
    FROM "UserLocation" l
    CROSS JOIN origin
    JOIN "User" u ON u."id" = l."userId"
    LEFT JOIN "UserPreference" p ON p."userId" = l."userId"
    WHERE ST_DWithin(l."point", origin.g, ${radiusMeters})
      AND l."userId" <> ${viewerId}::uuid
      AND l."isHidden" = false
      AND u."status" = 'ACTIVE'
      AND COALESCE(p."discoveryPaused", false) = false
    ORDER BY "distanceMeters" ASC
    LIMIT ${limit}`;

  return rows;
}
