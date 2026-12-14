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

**Status:** PostgreSQL (Phase 2) and authentication (Phase 3) are implemented. Socket.IO and the external services are wired in by later phases, as listed in the README checklist.

## Repository layout

```
LoveMap/
├── mobile/                 Expo app (Android + iOS)
│   └── src/
│       ├── app/            Expo Router routes: every file is a screen
│       │   ├── _layout.tsx         root stack, theme, gesture root
│       │   └── (tabs)/             Discover · Nearby · Matches · Messages · Profile
│       │   ├── (auth)/             sign-in · sign-up · forgot-password (signed out only)
│       │   ├── account/            change-password · delete-account
│       │   └── verify-email.tsx    modal
│       ├── components/     reusable UI (ui/ = design-system primitives)
│       ├── constants/      theme tokens, runtime config
│       ├── context/        AuthProvider (session state)
│       ├── hooks/          React hooks
│       ├── services/       API client + session/token refresh, secure token storage
│       └── types/          TypeScript types shared with backend responses
├── backend/
│   ├── src/
│   │   ├── app.ts          builds the Express app (no listen, so it's testable)
│   │   ├── server.ts       HTTP server, graceful shutdown
│   │   ├── config/         env validation
│   │   ├── controllers/    request handlers
│   │   ├── middleware/     errors, auth (requireAuth), RBAC (P13)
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

`mobile/src/screens` from the original brief maps to Expo Router conventions: screens live in `src/app/` (file-based routing). React context providers live in `src/context/`.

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

## Authentication (Phase 3)

```
sign in ──▶ access token (JWT, 15 min, memory) + refresh token (opaque, 30 days, keystore)
                │                                         │
   API call ────┘  401 TOKEN_EXPIRED ──▶ POST /auth/refresh ┘──▶ new pair; old refresh token revoked
                                          (single-flight)        reused old token ⇒ whole session revoked
```

| Decision | Rationale |
| --- | --- |
| **scrypt** (N=2^15, r=8, p=3) from `node:crypto` | OWASP-recommended parameters with no native dependency to build. Parameters are stored in each hash so they can be raised later. |
| **Opaque refresh tokens, hashed at rest, rotated on every use** | A database leak exposes no usable tokens. Rotation plus reuse detection turns a stolen token into a sign-out instead of silent access. |
| **Session (`sid`) checked on every request** | One indexed query makes logout, password change, suspension and deletion immediate rather than up to 15 minutes late. |
| **Route guards (`Stack.Protected`)** in the root layout | Signed-out users can't reach app screens, even by deep link; signing in or out switches stacks without manual navigation. |
| **Single-flight refresh** in `services/api.ts` | Two parallel refreshes would present the same token twice and trip reuse detection. |
| **6-digit codes, HMAC-hashed, 5 attempts** | Typing a code works without deep-link setup. The attempt cap bounds guessing at 5 in 10^6 per code, and the keyed hash stops offline brute force from a database dump. |
| **Email delivery stubbed** (`mail.service.ts`) | Development logs the code; tests capture it. A provider must be connected before launch. |

## Location privacy design (implemented in Phases 5–6)

- Exact coordinates are stored server-side only, never returned to other users.
- Other users see a position randomly offset per viewer pair and rounded, plus a bucketed distance (e.g. "~3 km").
- Discovery queries are rate-limited per user, and the viewer's own location must be fresh and plausible. This blocks triangulation by repeated queries from spoofed points.
- Users can hide their location, pause discovery, or delete their location history.
- Location is collected only in the foreground unless the user opts in explicitly.
