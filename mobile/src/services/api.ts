import { Config } from '@/constants/config';
import type { ApiErrorBody, HealthResponse } from '@/types/api';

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

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown; timeoutMs?: number };

/**
 * Thin fetch wrapper: JSON in/out, timeouts, and uniform ApiError failures.
 * Auth headers and token refresh are added in PHASE 3.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, timeoutMs = Config.requestTimeoutMs, headers, ...rest } = options;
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

export const api = {
  health: () => apiRequest<HealthResponse>('/health'),
};
