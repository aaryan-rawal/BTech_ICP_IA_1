import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validate } from '../middlewares/validate.middleware.js';
import { previewPortfolio } from '../controllers/preview.controller.js';
import { previewBodySchema } from '../validators/preview.validator.js';

export const basePath = '/preview';

const router = Router();

const previewLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    const resetTime = req.rateLimit?.resetTime ? new Date(req.rateLimit.resetTime).getTime() : 0;
    const minutesRemaining = resetTime
      ? Math.max(1, Math.ceil((resetTime - Date.now()) / 60000))
      : 60;

    res.status(429).json({
      success: false,
      error: {
        code: 'PREVIEW_RATE_LIMITED',
        message: `Preview limit reached (3 per hour). Try again in ${minutesRemaining} minute${
          minutesRemaining === 1 ? '' : 's'
        }.`,
        details: { minutesRemaining },
      },
    });
  },
});

router.post('/', previewLimiter, validate(previewBodySchema, 'body'), previewPortfolio);

export default router;
