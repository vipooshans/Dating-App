import { Router, type Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

import { env } from '../config/env.js';
import * as controller from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';

const WINDOW_MS = 15 * 60_000;
/** Attempts per email address per window, from one IP (login, reset). */
const PER_ACCOUNT_LIMIT = 10;

function limited(code: string, message: string) {
  return { error: { code, message } };
}

/** Built per app instance so every test app gets fresh rate-limit counters. */
export function createAuthRouter() {
  const router = Router();
  const ip = (req: Request) => ipKeyGenerator(req.ip ?? 'unknown');

  // Broad limit for every /auth endpoint, per IP.
  router.use(
    rateLimit({
      windowMs: WINDOW_MS,
      limit: env.AUTH_RATE_LIMIT_PER_15_MIN,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      keyGenerator: ip,
      message: limited('RATE_LIMITED', 'Too many attempts. Try again in a few minutes.'),
    }),
  );

  // Tighter limit per IP + email, against password guessing on one account.
  const perAccount = rateLimit({
    windowMs: WINDOW_MS,
    limit: PER_ACCOUNT_LIMIT,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      return `${ip(req)}|${email}`;
    },
    message: limited('RATE_LIMITED', 'Too many attempts for this account. Try again in 15 minutes.'),
  });

  router.post('/register', controller.register);
  router.post('/login', perAccount, controller.login);
  router.post('/refresh', controller.refresh);
  router.post('/logout', controller.logout);
  router.post('/logout-all', requireAuth, controller.logoutAll);
  router.post('/verify-email', requireAuth, controller.verifyEmail);
  router.post('/verify-email/resend', requireAuth, controller.resendEmailVerification);
  router.post('/forgot-password', perAccount, controller.forgotPassword);
  router.post('/reset-password', perAccount, controller.resetPassword);
  router.post('/change-password', requireAuth, controller.changePassword);

  return router;
}
