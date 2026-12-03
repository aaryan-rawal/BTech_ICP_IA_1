import { Router } from 'express';
import {
  register,
  login,
  getMe,
  githubAuthRedirect,
  githubAuthCallback,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { authLimiter } from '../middlewares/rateLimiters.js';
import { registerSchema, loginSchema } from '../validators/auth.validator.js';

export const basePath = '/auth';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);
router.get('/me', requireAuth, getMe);
router.get('/github', githubAuthRedirect);
router.get('/github/callback', githubAuthCallback);

export default router;
