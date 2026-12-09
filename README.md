# LoveMap ❤️

**Find Your Connection. Discover Your World.**

LoveMap is a location-based dating and social discovery app for Android and iOS. Its planned features are GPS-based nearby discovery on a map, swipe matching, real-time chat, video calls, nearby date spots and events, and a premium tier. The project is being built phase by phase; see the checklist below for the current state.

| Package | Stack | Purpose |
| --- | --- | --- |
| [`mobile/`](mobile/) | Expo SDK 58 · React Native 0.88 · Expo Router · Reanimated 4 · TypeScript | Android & iOS app |
| [`backend/`](backend/) | Node.js 24 · Express 5 · TypeScript · Zod · Pino · Vitest | REST API (+ Socket.IO from Phase 8) |
| [`admin/`](admin/) | Vite 8 · React 19 · TypeScript | Admin dashboard |
| Database | PostgreSQL 18 + PostGIS 3.6 · Prisma 7 | 19 tables, migrations, geo queries (local install or `docker-compose.yml`) |

## Quick start

```bash
npm run install:all     # install backend, mobile, admin dependencies
cp backend/.env.example backend/.env

npm run dev:backend     # API on http://localhost:4000/api
npm run dev:mobile      # Expo dev server (press a for Android)
npm run dev:admin       # Admin on http://localhost:5173
```

Full instructions, including emulator and device setup: [docs/setup.md](docs/setup.md).

## Documentation

- [docs/setup.md](docs/setup.md): environment setup, running, troubleshooting
- [docs/architecture.md](docs/architecture.md): system design and key decisions
- [docs/api.md](docs/api.md): REST API reference
- [docs/database.md](docs/database.md): data model and ER diagram

## Development checklist

Legend: ✅ done and verified · 🚧 in progress · ⬜ not started

| # | Phase | Status |
| --- | --- | --- |
| 1 | Development environment & project initialization | ✅ |
| 2 | PostgreSQL, PostGIS & Prisma | ✅ |
| 3 | Authentication & account management | ⬜ |
| 4 | Profile creation & photo uploads | ⬜ |
| 5 | Google Maps & GPS integration | ⬜ |
| 6 | Nearby discovery engine | ⬜ |
| 7 | Swipe & mutual matching | ⬜ |
| 8 | Real-time chat | ⬜ |
| 9 | Video calling (LiveKit) | ⬜ |
| 10 | Premium subscriptions (RevenueCat) | ⬜ |
| 11 | Verified profiles | ⬜ |
| 12 | Nearby places & events | ⬜ |
| 13 | Admin dashboard | ⬜ |
| 14 | Testing, security & deployment | ⬜ |
| 15 | Android & iOS release | ⬜ |

### Phase 1: what works today

- ✅ Monorepo layout: `mobile/`, `backend/`, `admin/`, `docs/`
- ✅ Backend: Express 5 + TypeScript, env validation (Zod), structured logging with secret redaction (Pino), request IDs, Helmet security headers, CORS allow-list, global rate limiting, JSON error format, graceful shutdown
- ✅ `GET /api/health`, covered by 5 automated tests
- ✅ Mobile: dark neon design system, five-tab navigation (Discover, Nearby, Matches, Messages, Profile), glass cards, gradient buttons, an animated brand mark
- ✅ Mobile → backend connection: the Discover tab shows live API status and latency, and auto-detects the dev machine's IP
- ✅ Admin: dark dashboard shell with live API status (requests proxied by Vite)
- ✅ Docker Compose file for PostgreSQL 17 + PostGIS 3.5

### Phase 2: what works today

- ✅ PostgreSQL 18 + PostGIS 3.6 connected through Prisma 7 (driver adapter)
- ✅ 19 tables and 17 enums covering every feature area; see [docs/database.md](docs/database.md) for the ER diagram
- ✅ UUID keys, foreign keys with explicit delete rules, unique constraints and indexes, plus GiST spatial indexes on user and event locations
- ✅ Database CHECK rules: age 18+, no self-likes or self-blocks, ordered match pairs (no duplicate matches), valid preference ranges
- ✅ `geo.service.ts`: store, update and delete a location; radius search with `ST_DWithin`, nearest first, excluding hidden, paused and inactive users
- ✅ Seeded interest and hobby catalogue (32 entries)
- ✅ `/api/health` reports database status and PostGIS version (503 if the database is down)
- ✅ 16 automated tests on an isolated `lovemap_test` database

### Not functional yet (shown honestly in the app)

Each tab shows a "Not available yet · arrives in Phase N" card. No profiles, login, map, swiping, chat, calls or payments work yet.
