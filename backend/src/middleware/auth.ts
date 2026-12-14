import type { RequestHandler } from 'express';

import { prisma } from '../config/database.js';
import type { Role } from '../generated/prisma/client.js';
import { assertCanSignIn } from '../services/auth.service.js';
import { HttpError } from '../utils/http-error.js';
import { AccessTokenError, verifyAccessToken } from '../utils/tokens.js';

export interface AuthContext {
  userId: string;
  role: Role;
  /** Session (refresh-token family) id. */
  sessionId: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

/**
 * Requires `Authorization: Bearer <access token>`.
 *
 * The session and account are re-read on every request, so logout, a password change, a
 * suspension, ban or deletion takes effect immediately instead of when the access token expires. An expired token gets the code
 * TOKEN_EXPIRED, which tells the client to refresh and retry.
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  const match = header?.match(/^Bearer ([A-Za-z0-9._~+/-]+=*)$/);
  if (!match) throw HttpError.unauthorized();

  let claims;
  try {
    claims = await verifyAccessToken(match[1]!);
  } catch (err) {
    if (err instanceof AccessTokenError && err.expired) {
      throw new HttpError(401, 'TOKEN_EXPIRED', 'Access token expired');
    }
    throw HttpError.unauthorized('Invalid access token');
  }

  // One indexed lookup checks both that the session is still live (not logged out, not revoked by a
  // password change) and the account's current status.
  const session = await prisma.refreshToken.findFirst({
    where: { familyId: claims.sid, userId: claims.sub, revokedAt: null, expiresAt: { gt: new Date() } },
    select: { user: { select: { status: true, role: true } } },
  });
  if (!session) throw HttpError.unauthorized('This session has ended. Please sign in again.');
  const { user } = session;
  try {
    assertCanSignIn(user);
  } catch {
    throw HttpError.unauthorized('This session is no longer valid');
  }

  // Role comes from the database, not the token, so a demotion applies at once.
  req.auth = { userId: claims.sub, role: user.role, sessionId: claims.sid };
  next();
};

/** Narrows `req.auth` after requireAuth has run. */
export function authOf(req: { auth?: AuthContext }): AuthContext {
  if (!req.auth) throw HttpError.unauthorized();
  return req.auth;
}
