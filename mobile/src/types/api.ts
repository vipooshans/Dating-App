/** Mirrors backend/src/utils/http-error.ts → ApiErrorBody. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

/** Mirrors backend/src/controllers/health.controller.ts → HealthResponse. */
export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: 'lovemap-api';
  version: string;
  environment: string;
  uptimeSeconds: number;
  startedAt: string;
  timestamp: string;
  database: 'ok' | 'error';
  postgis?: string;
  databaseLatencyMs?: number;
}

export type Gender = 'MAN' | 'WOMAN' | 'NON_BINARY' | 'OTHER';
export type Role = 'USER' | 'MODERATOR' | 'ADMIN';
export type AccountStatus = 'PENDING_PROFILE' | 'ACTIVE' | 'SUSPENDED' | 'BANNED' | 'DELETED';

/** Mirrors backend/src/services/auth.service.ts → Account. The signed-in user's own account. */
export interface Account {
  id: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  displayName: string;
  /** YYYY-MM-DD */
  dateOfBirth: string;
  gender: Gender | null;
  role: Role;
  status: AccountStatus;
  isVerified: boolean;
  createdAt: string;
}

/** Mirrors backend/src/services/auth.service.ts → SessionTokens. */
export interface SessionTokens {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

export interface AuthResult {
  user: Account;
  tokens: SessionTokens;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
  dateOfBirth: string;
}
