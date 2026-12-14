import { Config } from '@/constants/config';
import { tokenStorage } from '@/services/token-storage';
import type { Account, ApiErrorBody, AuthResult, HealthResponse, RegisterRequest } from '@/types/api';

/** Error raised for any failed API call, carrying the backend's error code when available. */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** True when the request never reached the server (offline, wrong URL, timeout). */
  get isNetworkError() {
    return this.status === 0;
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
  timeoutMs?: number;
  /** Send the access token, refreshing it once if it has expired. */
  auth?: boolean;
};

/** Thin fetch wrapper: JSON in/out, timeouts, and uniform ApiError failures. */
async function send<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, timeoutMs = Config.requestTimeoutMs, headers, auth: _auth, ...rest } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${Config.apiUrl}${path}`, {
      ...rest,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === 'AbortError';
    throw new ApiError(
      timedOut
        ? `Request timed out after ${timeoutMs / 1000}s`
        : `Cannot reach LoveMap server at ${Config.apiUrl}`,
      0,
      timedOut ? 'TIMEOUT' : 'NETWORK_ERROR',
    );
  } finally {
    clearTimeout(timer);
  }

  const text = await response.text();
  let data: unknown = undefined;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new ApiError('Server returned an invalid response', response.status, 'INVALID_RESPONSE');
    }
  }

  if (!response.ok) {
    const err = (data as ApiErrorBody | undefined)?.error;
    throw new ApiError(
      err?.message ?? `Request failed (${response.status})`,
      response.status,
      err?.code ?? 'HTTP_ERROR',
      err?.details,
    );
  }

  return data as T;
}

// ───────────────────────────── session ─────────────────────────────

let accessToken: string | null = null;
let refreshInFlight: Promise<AuthResult> | null = null;
let onSessionEnded: (() => void) | undefined;

/**
 * Owns the tokens. The access token lives in memory; the refresh token in secure storage.
 * Refreshes are single-flight: the server rotates refresh tokens and treats a reused one as theft,
 * so two parallel refreshes with the same token would sign the user out.
 */
export const session = {
  async start(result: AuthResult) {
    accessToken = result.tokens.accessToken;
    await tokenStorage.setRefreshToken(result.tokens.refreshToken);
  },

  async clear() {
    accessToken = null;
    await tokenStorage.clear();
  },

  /** Called when the server ends the session (revoked, expired, account suspended). */
  setOnSessionEnded(listener: (() => void) | undefined) {
    onSessionEnded = listener;
  },

  /** Exchanges the stored refresh token for new tokens. Throws ApiError('NO_SESSION') if there is none. */
  refresh(): Promise<AuthResult> {
    refreshInFlight ??= (async () => {
      const refreshToken = await tokenStorage.getRefreshToken();
      if (!refreshToken) throw new ApiError('Not signed in', 401, 'NO_SESSION');
      try {
        const result = await send<AuthResult>('/auth/refresh', { method: 'POST', body: { refreshToken } });
        await session.start(result);
        return result;
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          await session.clear();
          onSessionEnded?.();
        }
        throw err;
      }
    })().finally(() => {
      refreshInFlight = null;
    });
    return refreshInFlight;
  },
};

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!options.auth) return send<T>(path, options);

  const withToken = (): RequestOptions => ({
    ...options,
    headers: { ...options.headers, ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
  });

  try {
    if (!accessToken) await session.refresh();
    return await send<T>(path, withToken());
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    if (err.code === 'TOKEN_EXPIRED') {
      await session.refresh();
      return send<T>(path, withToken());
    }
    if (err.status === 401 && err.code !== 'NO_SESSION') {
      // The session was revoked server-side (logout elsewhere, password change, suspension).
      await session.clear();
      onSessionEnded?.();
    }
    throw err;
  }
}

// ───────────────────────────── endpoints ─────────────────────────────

export const api = {
  health: () => apiRequest<HealthResponse>('/health'),

  auth: {
    register: (body: RegisterRequest) => apiRequest<AuthResult>('/auth/register', { method: 'POST', body }),
    login: (email: string, password: string) =>
      apiRequest<AuthResult>('/auth/login', { method: 'POST', body: { email, password } }),
    logout: (refreshToken: string) => apiRequest<void>('/auth/logout', { method: 'POST', body: { refreshToken } }),
    logoutAll: () => apiRequest<void>('/auth/logout-all', { method: 'POST', auth: true }),
    verifyEmail: (code: string) =>
      apiRequest<{ user: Account }>('/auth/verify-email', { method: 'POST', body: { code }, auth: true }),
    resendVerification: () => apiRequest<{ sent: true }>('/auth/verify-email/resend', { method: 'POST', auth: true }),
    forgotPassword: (email: string) =>
      apiRequest<{ message: string }>('/auth/forgot-password', { method: 'POST', body: { email } }),
    resetPassword: (body: { email: string; code: string; newPassword: string }) =>
      apiRequest<void>('/auth/reset-password', { method: 'POST', body }),
    changePassword: (body: { currentPassword: string; newPassword: string }) =>
      apiRequest<void>('/auth/change-password', { method: 'POST', body, auth: true }),
  },

  me: () => apiRequest<{ user: Account }>('/users/me', { auth: true }),
  deleteAccount: (password: string) => apiRequest<void>('/account', { method: 'DELETE', body: { password }, auth: true }),
};

/** Maps a VALIDATION_ERROR's details to `{ field: message }` for inline form errors. */
export function fieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof ApiError) || err.code !== 'VALIDATION_ERROR' || !Array.isArray(err.details)) return {};
  const out: Record<string, string> = {};
  for (const issue of err.details as { path?: unknown[]; message?: string }[]) {
    const key = issue.path?.[0];
    if (typeof key === 'string' && issue.message && !out[key]) out[key] = issue.message;
  }
  return out;
}
