import { z } from 'zod';

const editableFieldInput = z.union([
  z.string().max(4000),
  z.object({
    value: z.string().max(4000),
    isEdited: z.boolean().optional(),
  }),
]);

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((val) => !val || /^https?:\/\/.+/.test(val), 'URL must start with http:// or https://')
  .optional()
  .or(z.literal(''));

const projectInputSchema = z.object({
  repoId: z.number().int().nullable().optional().default(null),
  title: z.string().trim().min(1, 'Project title is required').max(120),
  description: editableFieldInput,
  tags: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  liveUrl: optionalUrl,
  repoUrl: optionalUrl,
  image: optionalUrl,
  stars: z.number().int().min(0).optional().default(0),
  language: z.string().trim().max(60).optional().default(''),
  featured: z.boolean().optional().default(false),
  visible: z.boolean().optional().default(true),
  order: z.number().int().min(0).optional().default(0),
  score: z.number().min(0).optional().default(0),
  missing: z.boolean().optional().default(false),
  lowConfidence: z.boolean().optional().default(false),
});

const sectionItemSchema = z.object({
  title: z.string().trim().min(1, 'Item title is required').max(140),
  subtitle: z.string().trim().max(140).optional().default(''),
  startDate: z.string().trim().max(40).optional().default(''),
  endDate: z.string().trim().max(40).optional().default(''),
  description: z.string().trim().max(1200).optional().default(''),
  url: optionalUrl,
});

const sectionSchema = z.object({
  type: z.enum(['EXPERIENCE', 'EDUCATION', 'ACHIEVEMENT', 'SKILLS', 'LINKS']),
  items: z.array(sectionItemSchema).max(30).default([]),
});

export const slugPattern = /^[a-z0-9-]{3,30}$/;

export const updatePortfolioSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(slugPattern, 'Slug must be 3-30 lowercase letters, numbers, or hyphens')
      .optional(),
    profile: z
      .object({
        name: z.string().trim().min(1).max(120).optional(),
        location: z.string().trim().max(120).optional(),
        blog: z.string().trim().max(300).optional(),
        avatarUrl: z.string().trim().max(500).optional(),
      })
      .optional(),
    headline: editableFieldInput.optional(),
    bio: editableFieldInput.optional(),
    projects: z.array(projectInputSchema).max(100).optional(),
    sections: z.array(sectionSchema).max(10).optional(),
    templateId: z.enum(['minimal', 'bento', 'terminal']).optional(),
    theme: z
      .object({
        accent: z
          .string()
          .regex(/^#[0-9a-fA-F]{6}$/, 'Accent color must be a 6-digit hex code')
          .optional(),
        mode: z.enum(['light', 'dark']).optional(),
        fontPair: z.string().trim().min(1).max(60).optional(),
      })
      .optional(),
  })
  .strict();

export const publishPortfolioSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(slugPattern, 'Slug must be 3-30 lowercase letters, numbers, or hyphens')
    .optional(),
});

export const portfolioIdParamsSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid portfolio id'),
});
