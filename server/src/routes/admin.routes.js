import { Router } from 'express';
import {
  getAdminStats,
  getAdminQuota,
  listAdminGenerations,
  listAdminUsers,
  moderatePortfolio,
  listAdminTemplates,
  updateAdminTemplate,
} from '../controllers/admin.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  paginationQuerySchema,
  adminPortfolioActionSchema,
  adminTemplateIdParamsSchema,
  adminTemplateUpdateSchema,
} from '../validators/admin.validator.js';

export const basePath = '/admin';

const router = Router();

router.use(requireAuth, requireRole('ADMIN'));

router.get('/stats', getAdminStats);
router.get('/quota', getAdminQuota);
router.get('/generations', validate(paginationQuerySchema, 'query'), listAdminGenerations);
router.get('/users', validate(paginationQuerySchema, 'query'), listAdminUsers);
router.get('/templates', listAdminTemplates);
router.patch(
  '/templates/:id',
  validate(adminTemplateIdParamsSchema, 'params'),
  validate(adminTemplateUpdateSchema),
  updateAdminTemplate,
);
router.patch('/portfolios/:id', validate(adminPortfolioActionSchema), moderatePortfolio);

export default router;
