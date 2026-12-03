import { Router } from 'express';
import { downloadResume } from '../controllers/resume.controller.js';

export const basePath = '/public/portfolios';

const router = Router();
router.get('/:slug/resume.pdf', downloadResume);

export default router;
