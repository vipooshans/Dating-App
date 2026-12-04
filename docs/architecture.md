# Architecture

## System overview

```
┌──────────────────┐   HTTPS (REST)    ┌──────────────────────────┐      ┌──────────────────────┐
│  Mobile app      │ ────────────────▶ │  LoveMap API             │ ───▶ │ PostgreSQL + PostGIS │
│  Expo / RN       │ ◀──── WSS ──────▶ │  Express 5 + Socket.IO   │      │ (Prisma ORM)         │
└──────────────────┘   (Phase 8)       │                          │      └──────────────────────┘
┌──────────────────┐   HTTPS (REST)    │  • auth (JWT + refresh)  │ ───▶ Cloudinary / S3 (photos)
│  Admin dashboard │ ────────────────▶ │  • RBAC for /api/admin   │ ───▶ LiveKit (video tokens)
│  Vite + React    │                   │  • rate limiting, logs   │ ◀─── RevenueCat webhooks
└──────────────────┘                   └──────────────────────────┘ ───▶ Google Places API
```

**Status:** the boxes exist in Phase 1, but only `GET /api/health` is implemented. PostgreSQL and the external services are wired in from Phase 2 onwards, as listed in the README checklist.

## Repository layout

```
LoveMap/
├── mobile/                 Expo app (Android + iOS)
│   └── src/
│       ├── app/            Expo Router routes: every file is a screen
│       │   ├── _layout.tsx         root stack, theme, gesture root
│       │   └── (tabs)/             Discover · Nearby · Matches · Messages · Profile
│       ├── components/     reusable UI (ui/ = design-system primitives)
│       ├── constants/      theme tokens, runtime config
│       ├── hooks/          React hooks
│       ├── services/       API client (and later socket, storage)
│       └── types/          TypeScript types shared with backend responses
├── backend/
│   ├── src/
│   │   ├── app.ts          builds the Express app (no listen, so it's testable)
│   │   ├── server.ts       HTTP server, graceful shutdown
│   │   ├── config/         env validation
│   │   ├── controllers/    request handlers
│   │   ├── middleware/     errors, auth (P3), validation, RBAC (P13)
│   │   ├── routes/         routers mounted under /api
│   │   ├── services/       business logic (P2+)
│   │   ├── sockets/        Socket.IO handlers (P8)
│   │   └── utils/          logger, HttpError
│   ├── prisma/             schema and migrations (P2)
│   ├── scripts/            dev tooling
│   └── tests/              Vitest + Supertest
├── admin/                  Vite + React dashboard
├── docs/
└── docker-compose.yml
```

`mobile/src/screens` and `mobile/src/context` from the original brief map to Expo Router conventions. Screens live in `src/app/` (file-based routing). React context providers are added to `src/context/` when the first one is needed (the auth session in Phase 3).

## Key decisions

| Decision | Rationale |
| --- | --- |
| **Separate packages, not npm workspaces** | Metro (React Native) and npm workspace hoisting interact badly. Independent `node_modules` keep each app predictable. Shared API types are mirrored in `mobile/src/types` for now; a shared package can be added once the API surface stabilises. |
| **Expo development build** (`expo-dev-client`) | Google Maps, LiveKit and RevenueCat need native code that Expo Go can't load. |
| **Expo Router JS `Tabs`** | Gives full control over the neon/glass tab bar styling on both platforms. |
| **`createApp()` separate from `server.ts`** | Tests run the real app in-process with Supertest, with no open port. A raw `http.Server` lets Socket.IO share the port in Phase 8. |
| **Fail-fast env validation (Zod)** | A misconfigured deployment crashes at boot instead of leaking errors to users. |
| **Uniform error body** `{ error: { code, message, details?, requestId? } }` | Clients switch on `code`; `requestId` ties a user-visible error to server logs. |
| **Security defaults from Phase 1** | Helmet headers, CORS allow-list (native apps send no `Origin`), 100 kB JSON limit, global rate limit, log redaction of auth headers, passwords and tokens. |
| **PostGIS in Docker, bound to 127.0.0.1** | Same engine locally and in production; the database is never exposed to the LAN. |

## Location privacy design (implemented in Phases 5–6)

- Exact coordinates are stored server-side only, never returned to other users.
- Other users see a position randomly offset per viewer pair and rounded, plus a bucketed distance (e.g. "~3 km").
- Discovery queries are rate-limited per user, and the viewer's own location must be fresh and plausible. This blocks triangulation by repeated queries from spoofed points.
- Users can hide their location, pause discovery, or delete their location history.
- Location is collected only in the foreground unless the user opts in explicitly.
