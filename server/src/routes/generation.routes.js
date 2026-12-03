import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth, requireAuthOrQueryToken } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { startGeneration, streamGeneration } from '../controllers/generation.controller.js';
import {
  startGenerationSchema,
  streamGenerationParamsSchema,
} from '../validators/generation.validator.js';

export const basePath = '/generations';

const router = Router();

function makeRateLimitHandler(code, label) {
  return (req, res) => {
    const resetTime = req.rateLimit?.resetTime ? new Date(req.rateLimit.resetTime).getTime() : 0;
    const minutesRemaining = resetTime
      ? Math.max(1, Math.ceil((resetTime - Date.now()) / 60000))
      : 15;

    res.status(429).json({
      success: false,
      error: {
        code,
        message: `${label} rate limit exceeded. Try again in ${minutesRemaining} minute${
          minutesRemaining === 1 ? '' : 's'
        }.`,
        details: { minutesRemaining },
      },
    });
  };
}

const ipGenerationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: makeRateLimitHandler('RATE_LIMIT_EXCEEDED', 'Generation IP'),
});

const userGenerationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => String(req.user?.id || req.ip),
  standardHeaders: true,
  legacyHeaders: false,
  handler: makeRateLimitHandler('RATE_LIMIT_EXCEEDED', 'Generation user'),
});

router.post(
  '/',
  ipGenerationLimiter,
  requireAuth,
  userGenerationLimiter,
  validate(startGenerationSchema, 'body'),
  startGeneration
);

router.get(
  '/:jobId/stream',
  requireAuthOrQueryToken,
  validate(streamGenerationParamsSchema, 'params'),
  streamGeneration
);

export default router;
