import { Router } from 'express';
import {
  getMyPortfolio,
  updateMyPortfolio,
  publishMyPortfolio,
  unpublishMyPortfolio,
} from '../controllers/portfolio.controller.js';
import { getMyAnalytics } from '../controllers/analytics.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  updatePortfolioSchema,
  publishPortfolioSchema,
  portfolioIdParamsSchema,
} from '../validators/portfolio.validator.js';
import { analyticsQuerySchema } from '../validators/event.validator.js';

export const basePath = '/portfolios';

const router = Router();

router.use(requireAuth);

router.get('/me', getMyPortfolio);
router.patch('/me', validate(updatePortfolioSchema), updateMyPortfolio);
router.patch(
  '/:id',
  validate(portfolioIdParamsSchema, 'params'),
  validate(updatePortfolioSchema),
  updateMyPortfolio,
);
router.post('/me/publish', validate(publishPortfolioSchema), publishMyPortfolio);
router.post('/me/unpublish', unpublishMyPortfolio);
router.get('/me/analytics', validate(analyticsQuerySchema, 'query'), getMyAnalytics);

export default router;
