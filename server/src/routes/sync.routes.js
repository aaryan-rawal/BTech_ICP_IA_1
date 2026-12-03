import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { syncPortfolio } from '../controllers/sync.controller.js';

export const basePath = '/portfolios/me/sync';

const router = Router();

router.post('/', requireAuth, syncPortfolio);

export default router;
