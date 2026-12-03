import { z } from 'zod';

export const trackEventSchema = z.object({
  type: z.enum(['VIEW', 'RESUME_DOWNLOAD', 'PROJECT_CLICK']),
  projectId: z.string().trim().max(120).optional().nullable(),
  referrer: z.string().trim().max(500).optional().nullable(),
});

export const analyticsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(180).default(30),
});
