# Database

PostgreSQL 18 with PostGIS 3.6, accessed through Prisma 7 (`@prisma/adapter-pg` driver adapter).

| Item | Location |
| --- | --- |
| Schema | [backend/prisma/schema.prisma](../backend/prisma/schema.prisma) |
| Prisma config | [backend/prisma.config.ts](../backend/prisma.config.ts) |
| Migrations | [backend/prisma/migrations/](../backend/prisma/migrations/) |
| Seed (interest catalogue) | [backend/prisma/seed.ts](../backend/prisma/seed.ts) |
| Client singleton | [backend/src/config/database.ts](../backend/src/config/database.ts) |
| PostGIS queries | [backend/src/services/geo.service.ts](../backend/src/services/geo.service.ts) |
| Generated client (git-ignored) | `backend/src/generated/prisma/` |

## Commands (run in `backend/`)

| Command | What it does |
| --- | --- |
| `npm run db:migrate` | Create and apply a migration after editing `schema.prisma` (development) |
| `npm run db:deploy` | Apply pending migrations (CI and production; never generates new ones) |
| `npm run db:status` | Show which migrations are applied |
| `npm run db:seed` | Insert or update the interest and hobby catalogue (safe to re-run) |
| `npm run db:generate` | Regenerate the Prisma client (also runs on `npm install`) |
| `npm run db:studio` | Browse data in Prisma Studio |

## ER diagram

```mermaid
erDiagram
  User ||--o{ RefreshToken : "sessions"
  User ||--o{ UserPhoto : "photos (0–8)"
  User ||--o| UserLocation : "current location"
  User ||--o| UserPreference : "discovery prefs"
  User ||--o{ UserInterest : ""
  Interest ||--o{ UserInterest : ""
  User ||--o{ Like : "sends (fromUserId)"
  User ||--o{ Like : "receives (toUserId)"
  User ||--o{ Match : "userA"
  User ||--o{ Match : "userB"
  Match ||--o| Conversation : "chat"
  Conversation ||--o{ Message : ""
  User ||--o{ Message : "sender"
  Match ||--o{ VideoCall : ""
  User ||--o{ VideoCall : "caller / callee"
  User ||--o{ Block : "blocker / blocked"
  User ||--o{ Report : "reporter / reported / reviewer"
  Message |o--o{ Report : "reported message"
  UserPhoto |o--o{ Report : "reported photo"
  User ||--o{ Verification : "user / reviewer"
  User ||--o{ Subscription : ""
  User |o--o{ Event : "creator / moderator"
  User ||--o{ SavedPlace : ""
  User ||--o{ Notification : ""
  User |o--o{ AuditLog : "actor"

  User {
    uuid id PK
    string email UK
    string phone UK
    string passwordHash
    Role role
    AccountStatus status
    date dateOfBirth "CHECK 18+"
    bool isVerified
    timestamptz premiumUntil
  }
  UserLocation {
    uuid userId PK,FK
    geography point "GiST index"
    bool isHidden
  }
  Like {
    uuid fromUserId FK
    uuid toUserId FK
    SwipeAction action "LIKE / SUPER_LIKE / PASS"
  }
  Match {
    uuid userAId FK "CHECK userAId < userBId"
    uuid userBId FK
    MatchStatus status
  }
  Message {
    uuid conversationId FK
    uuid senderId FK
    MessageType type
    timestamptz readAt
  }
  Event {
    geography point "GiST index"
    EventStatus status
  }
```

## Tables

| Table | Purpose | Key constraints |
| --- | --- | --- |
| `User` | Account and core profile | unique `email`, `phone`; CHECK age ≥ 18 |
| `RefreshToken` | Hashed refresh tokens, rotated per family | unique `tokenHash`; index `familyId` |
| `UserPhoto` | Profile photos with moderation state | unique (`userId`, `position`); position 0–8 |
| `UserLocation` | Current location (`geography(Point,4326)`) | PK `userId`; **GiST** index on `point` |
| `Interest` / `UserInterest` | Interest and hobby catalogue, user selections | unique `name`; composite PK |
| `UserPreference` | Interested-in, age/distance filters, pause, notification prefs | CHECK 18 ≤ min ≤ max ≤ 120; distance 1–500 km |
| `Like` | Every swipe (LIKE, SUPER_LIKE, PASS) | unique (`from`, `to`); CHECK not self |
| `Match` | Mutual match | ordered pair CHECK + unique, so duplicates are impossible |
| `Conversation` / `Message` | 1:1 chat per match; read receipts via `readAt` | unique `matchId`; index (`conversationId`, `createdAt`) |
| `Block` | Blocks | unique (`blocker`, `blocked`); CHECK not self |
| `Report` | Safety reports (user, message or photo) | survives account deletion (SET NULL) |
| `Verification` | Email, phone and password-reset codes (HMAC-hashed, expiry, attempt count); selfie/liveness decisions | no biometric data stored |
| `Subscription` | RevenueCat-verified entitlements | unique `originalTransactionId` |
| `Event` | Moderated public events at public venues | GiST on `point`; unique (`source`, `externalId`) |
| `SavedPlace` | Bookmarked public places (Google Places) | unique (`userId`, `googlePlaceId`) |
| `Notification` | In-app notification feed | index (`userId`, `createdAt`) |
| `VideoCall` | LiveKit call log | unique `roomName`; CHECK not self |
| `AuditLog` | Security and admin actions | index (`actorId`, `createdAt`) |

## PostGIS

- The first migration enables the extension: `CREATE EXTENSION IF NOT EXISTS postgis`.
- Prisma can't read or write `geography`, so these columns are declared `Unsupported(...)` and accessed only through parameterised raw SQL in `geo.service.ts`. Tagged templates mean values are always bound, never concatenated.
- Radius search uses `ST_DWithin(point, origin, metres)`, which uses the GiST index. Results are ordered by `ST_Distance`.
- `spatial_ref_sys` (created by PostGIS) is declared an external table in `prisma.config.ts`, so Prisma never tries to drop it.
- **Privacy:** `findNearbyUsers` returns user IDs and distances only, never coordinates. Phase 6 adds distance bucketing, per-viewer position fuzzing and anti-triangulation rate limits before any of this reaches the mobile app.

## Data retention

1. *Delete account* (`DELETE /api/account`) sets `status = DELETED` and `deletedAt`, hides the user everywhere, revokes all sessions and deletes the location row.
2. A purge job (**not built yet**) then hard-deletes the `User` row. Foreign keys decide what goes with it:
   - **Cascade:** photos, location, preferences, interests, swipes, matches, conversations, messages, tokens, notifications, saved places, calls, subscriptions.
   - **Set null** (kept for safety and compliance): reports, audit log entries, events the user created or moderated.
3. `DELETE /api/location` removes the location row immediately.

## Tests

`npm test` runs against a separate database, `<name>_test` (e.g. `lovemap_test`), which is created and migrated automatically. Tests refuse to run against a database whose name doesn't end in `_test`. They cover PostGIS radius search, exclusion of hidden, paused and inactive users, location deletion, age, self-like and duplicate-match constraints, and the cascade and set-null rules on deletion.
