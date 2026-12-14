import { Router } from 'express';

import { deleteAccount, getMe } from '../controllers/auth.controller.js';
import { getHealth } from '../controllers/health.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { createAuthRouter } from './auth.routes.js';

/** Root API router mounted at /api. Feature routers are added here phase by phase. */
export function createApiRouter() {
  const router = Router();

  router.get('/health', getHealth);
  router.use('/auth', createAuthRouter());

  router.get('/users/me', requireAuth, getMe);
  router.delete('/account', requireAuth, deleteAccount);

  return router;
}
