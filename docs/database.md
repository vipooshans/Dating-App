# Database

**Status:** not yet implemented. The Prisma schema, migrations and ER diagram are delivered in **Phase 2**.

## Engine

- PostgreSQL 17 with PostGIS 3.5 (`docker-compose.yml`, service `postgres`)
- Prisma ORM for models and migrations. PostGIS `geography(Point, 4326)` columns and their GiST indexes are managed with raw SQL in migrations, because Prisma has no native geography type.
- Local connection string: `postgresql://lovemap:lovemap_dev_password@localhost:5432/lovemap`

## Planned models (Phase 2)

`User`, `UserPhoto`, `UserLocation`, `UserInterest`, `UserPreference`, `Like`, `Match`, `Conversation`, `Message`, `Block`, `Report`, `Verification`, `Subscription`, `Event`, `SavedPlace`, `Notification`, `VideoCall`, plus `RefreshToken` and `AuditLog` for security.

Conventions:

- UUID primary keys.
- `createdAt` and `updatedAt` on every table.
- Foreign keys with explicit `onDelete` behaviour.
- Unique constraints that prevent duplicate likes and matches (ordered user-pair key).
- A GiST index on `UserLocation.point` for `ST_DWithin` radius queries.
