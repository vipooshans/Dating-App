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
| 3 | Authentication & account management | 🚧 |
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

### Phase 3: what works today

Status 🚧: the backend is covered by 21 automated tests and a live smoke test, and the mobile app typechecks, lints and bundles. It still has to be tried on a phone or emulator before it is marked ✅.

- ✅ Sign up with email, password, name and date of birth (18+ checked in the app, the API and the database)
- ✅ Sign in and sign out; stay signed in across app restarts (refresh token in the OS keystore via `expo-secure-store`)
- ✅ Short-lived access tokens (JWT, 15 min) with rotating refresh tokens (30 days, stored hashed); reuse of an old refresh token ends that session everywhere
- ✅ Logout, a password change, suspension or deletion takes effect at once, not when the access token expires
- ✅ Email verification and password reset with 6-digit codes (hashed, 15-minute expiry, 5 attempts, 60 s resend cooldown)
- ✅ Change password (signs out other devices), sign out on all devices, delete account (soft delete, location erased, all sessions ended)
- ✅ scrypt password hashing; login rate limits per IP and per account; same response for unknown email and wrong password; audit log of security events
- ✅ Mobile: sign-in, sign-up, forgot-password, verify-email, change-password and delete-account screens; route guards keep signed-out users out of the app; an offline screen when a saved session can't be restored

**Not built yet:** no email provider is connected. In development the codes are printed in the backend terminal; in production nothing is sent (connect a provider before launch). The purge job that permanently erases deleted accounts is also not built yet.

### Not functional yet (shown honestly in the app)

Tabs that aren't built yet show a "Not available yet · arrives in Phase N" card. No profiles, map, swiping, chat, calls or payments work yet.
