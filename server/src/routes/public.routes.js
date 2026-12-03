import { Router } from 'express';
import { getPublicPortfolio, trackPublicEvent } from '../controllers/public.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { publicEventLimiter } from '../middlewares/rateLimiters.js';
import { trackEventSchema } from '../validators/event.validator.js';

export const basePath = '/public/portfolios';

const router = Router();

router.get('/:slug', getPublicPortfolio);
router.post('/:slug/events', publicEventLimiter, validate(trackEventSchema), trackPublicEvent);

export default router;
