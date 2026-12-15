import { Router } from 'express';
import type { Logger } from '../logger.js';
import type { Store } from '../store/types.js';

/** Builds the health route: 200 when the store answers, 503 when it does not. */
export function createHealthRouter(store: Store, logger: Logger): Router {
  const router = Router();
  router.get('/health', async (_req, res) => {
    try {
      await store.ping();
      res.json({ status: 'ok', store: store.kind });
    } catch (error) {
      logger.error('The health check could not reach the store.', error);
      res.status(503).json({ status: 'unavailable', store: store.kind });
    }
  });
  return router;
}
