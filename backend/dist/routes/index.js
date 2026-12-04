import { Router } from 'express';
import { getHealth } from '../controllers/health.controller.js';
/** Root API router mounted at /api. Feature routers are added here phase by phase. */
export const apiRouter = Router();
apiRouter.get('/health', getHealth);
//# sourceMappingURL=index.js.map