import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

import { errors as joseErrors, jwtVerify, SignJWT } from 'jose';

import { env } from '../config/env.js';
import type { Role } from '../generated/prisma/client.js';

const ISSUER = 'lovemap-api';
const AUDIENCE = 'lovemap-app';
const accessKey = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
// Separate key for one-time codes, derived so the JWT key is never used for two purposes.
const codeKey = createHmac('sha256', env.JWT_ACCESS_SECRET).update('lovemap:one-time-codes').digest();

export interface AccessTokenClaims {
  /** User id. */
  sub: string;
  role: Role;
  /** Session id: the refresh-token family this access token was issued with. */
  sid: string;
}

export async function signAccessToken(claims: AccessTokenClaims) {
  const expiresAt = new Date(Date.now() + env.ACCESS_TOKEN_TTL_MINUTES * 60_000);
  const token = await new SignJWT({ role: claims.role, sid: claims.sid })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(claims.sub)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(accessKey);
  return { token, expiresAt };
}

export class AccessTokenError extends Error {
  constructor(public readonly expired: boolean) {
    super(expired ? 'Access token expired' : 'Invalid access token');
  }
}

export async function verifyAccessToken(token: string): Promise<AccessTokenClaims> {
  try {
    const { payload } = await jwtVerify(token, accessKey, {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: ['HS256'],
    });
    if (typeof payload.sub !== 'string' || typeof payload.sid !== 'string' || typeof payload.role !== 'string') {
      throw new AccessTokenError(false);
    }
    return { sub: payload.sub, sid: payload.sid, role: payload.role as Role };
  } catch (err) {
    if (err instanceof AccessTokenError) throw err;
    throw new AccessTokenError(err instanceof joseErrors.JWTExpired);
  }
}

/** Opaque refresh token (256 bits). Only its SHA-256 hash is stored. */
export function generateRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** Six-digit one-time code, uniformly random. */
export function generateCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

/** Keyed hash: a leaked database alone is not enough to brute-force the 10^6 code space offline. */
export function hashCode(code: string): string {
  return createHmac('sha256', codeKey).update(code).digest('hex');
}

export function codeMatches(code: string, storedHash: string): boolean {
  const a = Buffer.from(hashCode(code), 'hex');
  const b = Buffer.from(storedHash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
