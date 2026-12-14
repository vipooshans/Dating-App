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
 * The account is re-read on every request, so a suspension, ban or deletion takes effect
 * immediately instead of when the access token expires. An expired token gets the code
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

  const user = await prisma.user.findUnique({ where: { id: claims.sub }, select: { status: true, role: true } });
  if (!user) throw HttpError.unauthorized();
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
