import { Router } from 'express';
import { listTemplates } from '../controllers/template.controller.js';

export const basePath = '/templates';

const router = Router();

router.get('/', listTemplates);

export default router;
