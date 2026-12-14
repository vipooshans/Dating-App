# API reference

Base URL (development): `http://localhost:4000/api`

## Conventions

- JSON request and response bodies (`Content-Type: application/json`, max 100 kB).
- Every response carries an `x-request-id` header. Send your own `x-request-id` (≤ 64 chars) to correlate requests.
- Errors always use this shape:

```json
{ "error": { "code": "NOT_FOUND", "message": "Route GET /api/x not found", "requestId": "…" } }
```

| Code | HTTP | Meaning |
| --- | --- | --- |
| `BAD_REQUEST` / `VALIDATION_ERROR` | 400 | Invalid input (`details` lists the issues) |
| `INVALID_JSON` | 400 | Body is not valid JSON |
| `UNAUTHORIZED` | 401 | Missing or invalid credentials |
| `FORBIDDEN` | 403 | Authenticated but not allowed |
| `NOT_FOUND` | 404 | Unknown route or resource |
| `CONFLICT` | 409 | Duplicate or conflicting state |
| `PAYLOAD_TOO_LARGE` | 413 | Body over the size limit |
| `RATE_LIMITED` | 429 | Too many requests (see `RateLimit` headers) |
| `INTERNAL_ERROR` | 500 | Unexpected server error |

Endpoints add more specific codes (e.g. `EMAIL_TAKEN`, `TOKEN_EXPIRED`); they are listed with each endpoint below.

## Implemented endpoints

### `GET /api/health`

Liveness check. No authentication.

```json
{
  "status": "ok",
  "service": "lovemap-api",
  "version": "0.1.0",
  "environment": "development",
  "uptimeSeconds": 42,
  "startedAt": "2026-12-04T12:25:37.499Z",
  "timestamp": "2026-12-04T12:26:19.012Z",
  "database": "not_configured"
}
```

`database` is `ok` or `error` (the endpoint returns 503 when the database is unreachable).

## Authentication

Protected endpoints need `Authorization: Bearer <accessToken>`.

| Token | Lifetime | Where the app keeps it | Notes |
| --- | --- | --- | --- |
| Access token (JWT, HS256) | 15 min (`ACCESS_TOKEN_TTL_MINUTES`) | Memory only | Carries `sub` (user id), `role`, `sid` (session id) |
| Refresh token (opaque, 256-bit) | 30 days (`REFRESH_TOKEN_TTL_DAYS`) | OS keystore (`expo-secure-store`) | Stored server-side as a SHA-256 hash; single use |

- When the access token expires, protected endpoints return `401 TOKEN_EXPIRED`. Call `POST /auth/refresh` and retry once.
- Every refresh **rotates** the refresh token. Presenting an already-used refresh token is treated as theft: the whole session (all tokens descended from that sign-in) is revoked. Clients must never run two refreshes in parallel.
- The session and the account status are checked on every request, so logout, password change, suspension and deletion apply immediately.

Sign-in and session responses (`register`, `login`, `refresh`) all return:

```json
{
  "user": {
    "id": "…", "email": "amara@example.com", "emailVerified": false,
    "fullName": "Amara Perera", "displayName": "Amara", "dateOfBirth": "1998-05-20",
    "gender": null, "role": "USER", "status": "PENDING_PROFILE", "isVerified": false,
    "createdAt": "2026-12-14T18:27:46.000Z"
  },
  "tokens": {
    "accessToken": "eyJ…", "accessTokenExpiresAt": "…",
    "refreshToken": "…", "refreshTokenExpiresAt": "…"
  }
}
```

### Rate limits

| Scope | Limit |
| --- | --- |
| Whole API, per IP | `RATE_LIMIT_PER_MINUTE` (default 120/min) |
| `/auth/*`, per IP | `AUTH_RATE_LIMIT_PER_15_MIN` (default 50 per 15 min) |
| `login`, `forgot-password`, `reset-password`, per IP + email | 10 per 15 min |
| One-time codes | 5 wrong attempts per code, then a new code is needed; 60 s between resends |

## Implemented endpoints: auth and account

| Method & path | Auth | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| `POST /auth/register` | – | `email`, `password` (8–128), `fullName` (≤ 80), `dateOfBirth` (`YYYY-MM-DD`, 18+), `displayName?` (≤ 30) | `201` session | `409 EMAIL_TAKEN`, `400 VALIDATION_ERROR` |
| `POST /auth/login` | – | `email`, `password` | `200` session | `401 INVALID_CREDENTIALS`, `403 ACCOUNT_SUSPENDED` / `ACCOUNT_BANNED` |
| `POST /auth/refresh` | – | `refreshToken` | `200` session (new refresh token) | `401 INVALID_REFRESH_TOKEN`, `403 ACCOUNT_*` |
| `POST /auth/logout` | – | `refreshToken` | `204` (idempotent) | – |
| `POST /auth/logout-all` | ✓ | – | `204` | – |
| `POST /auth/verify-email` | ✓ | `code` (6 digits) | `200 { user }` | `400 INVALID_CODE` / `CODE_EXPIRED` / `TOO_MANY_ATTEMPTS` |
| `POST /auth/verify-email/resend` | ✓ | – | `202` | `409 ALREADY_VERIFIED`, `429 RESEND_TOO_SOON` |
| `POST /auth/forgot-password` | – | `email` | `202` (always, whether or not the account exists) | – |
| `POST /auth/reset-password` | – | `email`, `code`, `newPassword` | `204`; signs out every device | `400 INVALID_CODE` / `CODE_EXPIRED` / `TOO_MANY_ATTEMPTS` |
| `POST /auth/change-password` | ✓ | `currentPassword`, `newPassword` | `204`; signs out other devices | `400 WRONG_PASSWORD` / `SAME_PASSWORD` |
| `GET /users/me` | ✓ | – | `200 { user }` | `401` |
| `DELETE /account` | ✓ | `password` | `204` | `400 WRONG_PASSWORD` |

Notes:

- Emails are trimmed and lower-cased; sign-in is case-insensitive.
- A wrong password and an unknown email give the same `401 INVALID_CREDENTIALS` and take the same time.
- New accounts start as `PENDING_PROFILE` (profile completion is Phase 4) and get an email verification code straight away.
- `DELETE /account` soft-deletes: the account is hidden and signed out everywhere, and its location row is deleted at once. Signing in afterwards returns `INVALID_CREDENTIALS`. See [database.md](database.md#data-retention).
- **Email delivery:** no provider is connected yet. In development, codes are logged by the backend (`📧 [dev mail] … 123456`). In production nothing is sent.

## Planned endpoints

| Area | Endpoints | Phase |
| --- | --- | --- |
| Profile | `PUT /users/me`, `POST /users/photos` | 4 |
| Location | `PUT /location`, `DELETE /location` | 5 |
| Discovery | `GET /discovery`, `GET /discovery/nearby` | 6 |
| Likes & matches | `POST /likes`, `GET /matches`, `DELETE /matches/:id` | 7 |
| Messaging | `GET /messages/:matchId`, `POST /messages` (+ Socket.IO) | 8 |
| Video | `POST /video/token`, `POST /video/call` | 9 |
| Subscriptions | `GET /subscriptions`, `POST /subscriptions/webhook` | 10 |
| Places & events | `GET /places/nearby`, `GET /events/nearby`, `POST /events` | 12 |
| Safety | `POST /reports`, `POST /blocks` | 7 |
| Admin | `/admin/*` (RBAC) | 13 |
