import { z } from 'zod';

const GITHUB_USERNAME_REGEX = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

export const startGenerationSchema = z.object({
  username: z
    .string({ required_error: 'GitHub username is required' })
    .trim()
    .min(1, 'GitHub username is required')
    .max(39, 'GitHub username cannot exceed 39 characters')
    .regex(GITHUB_USERNAME_REGEX, 'Invalid GitHub username format'),
  force: z.boolean().optional().default(false),
});

export const streamGenerationParamsSchema = z.object({
  jobId: z
    .string({ required_error: 'Job ID is required' })
    .trim()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid generation jobId'),
});
