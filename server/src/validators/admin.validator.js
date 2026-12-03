import { z } from 'zod';

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().trim().max(50).optional().default('-createdAt'),
  search: z.string().trim().max(100).optional().default(''),
});

export const adminPortfolioActionSchema = z
  .object({
    action: z.enum(['TAKEDOWN', 'RESTORE']),
    reason: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.action === 'TAKEDOWN' && (!data.reason || data.reason.trim().length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['reason'],
        message: 'A takedown reason of at least 3 characters is required',
      });
    }
  });

export const adminTemplateIdParamsSchema = z.object({
  id: z.enum(['minimal', 'bento', 'terminal']),
});

export const adminTemplateUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().min(1).max(300).optional(),
    previewImage: z
      .string()
      .trim()
      .max(500)
      .refine((value) => !value || /^https?:\/\/.+/.test(value), 'Image URL must use HTTP or HTTPS')
      .optional(),
    isActive: z.boolean().optional(),
    defaultTheme: z
      .object({
        accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
        mode: z.enum(['light', 'dark']).optional(),
        fontPair: z.string().trim().min(1).max(60).optional(),
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0, 'At least one theme field is required')
      .optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'At least one template field is required');
