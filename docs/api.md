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

`database` will report `ok` or `error` from Phase 2.

## Planned endpoints

| Area | Endpoints | Phase |
| --- | --- | --- |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/refresh`, `/auth/verify-email`, `/auth/forgot-password`, `/auth/reset-password` | 3 |
| Profile | `GET/PUT /users/me`, `POST /users/photos` | 4 |
| Location | `PUT /location`, `DELETE /location` | 5 |
| Discovery | `GET /discovery`, `GET /discovery/nearby` | 6 |
| Likes & matches | `POST /likes`, `GET /matches`, `DELETE /matches/:id` | 7 |
| Messaging | `GET /messages/:matchId`, `POST /messages` (+ Socket.IO) | 8 |
| Video | `POST /video/token`, `POST /video/call` | 9 |
| Subscriptions | `GET /subscriptions`, `POST /subscriptions/webhook` | 10 |
| Places & events | `GET /places/nearby`, `GET /events/nearby`, `POST /events` | 12 |
| Safety | `POST /reports`, `POST /blocks`, `DELETE /account` | 3/7 |
| Admin | `/admin/*` (RBAC) | 13 |
