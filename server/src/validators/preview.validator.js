import { z } from 'zod';

const GITHUB_USERNAME_REGEX = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

export const previewBodySchema = z.object({
  username: z
    .string({ required_error: 'GitHub username is required' })
    .trim()
    .min(1, 'GitHub username is required')
    .max(39, 'GitHub username cannot exceed 39 characters')
    .regex(GITHUB_USERNAME_REGEX, 'Invalid GitHub username format'),
});
