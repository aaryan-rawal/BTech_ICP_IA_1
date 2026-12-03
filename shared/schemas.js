import { z } from 'zod';

export const editableSchema = (valueSchema) =>
  z.object({
    value: valueSchema,
    isEdited: z.boolean(),
  });

export const aiProjectSchema = z.object({
  description: z.string().trim().min(1).max(220),
  tags: z.array(z.string().trim().min(1).max(32)).min(1).max(5),
});

export const aiBioSchema = z.object({
  headline: z.string().trim().min(1).max(120),
  bio: z.string().trim().min(1).max(500),
});

export const projectSchema = z.object({
  repoId: z.number().int().nullable(),
  title: z.string().trim().min(1).max(120),
  description: editableSchema(z.string().max(500)),
  tags: z.array(z.string().trim().min(1).max(40)).max(10),
  liveUrl: z.string().optional(),
  repoUrl: z.string().optional(),
  image: z.string().optional(),
  stars: z.number().int().nonnegative(),
  language: z.string().optional(),
  featured: z.boolean(),
  visible: z.boolean(),
  order: z.number().int().nonnegative(),
  score: z.number().min(0).max(100),
  missing: z.boolean().optional(),
  lowConfidence: z.boolean().optional(),
});

export const sectionItemSchema = z.object({
  title: z.string().trim().min(1).max(140),
  subtitle: z.string().max(140).optional(),
  startDate: z.string().max(40).optional(),
  endDate: z.string().max(40).optional(),
  description: z.string().max(600).optional(),
  url: z.string().optional(),
});

export const sectionSchema = z.object({
  type: z.enum(['EXPERIENCE', 'EDUCATION', 'ACHIEVEMENT', 'SKILLS', 'LINKS']),
  items: z.array(sectionItemSchema),
});

export const contributionsSchema = z.object({
  total: z.number().int().nonnegative(),
  weeks: z.array(
    z.object({
      days: z.array(
        z.object({
          date: z.string(),
          count: z.number().int().nonnegative(),
        })
      ),
    })
  ),
});

export const profileSchema = z.object({
  name: z.string().min(1),
  username: z.string().min(1),
  avatarUrl: z.string().min(1),
  location: z.string().optional(),
  blog: z.string().optional(),
  followers: z.number().int().nonnegative(),
  publicRepos: z.number().int().nonnegative(),
  githubUrl: z.string().min(1),
});

export const portfolioDataSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,39}$/),
  status: z.enum(['DRAFT', 'GENERATING', 'READY', 'FAILED', 'PUBLISHED', 'TAKEN_DOWN']),
  profile: profileSchema,
  headline: editableSchema(z.string().max(180)),
  bio: editableSchema(z.string().max(1000)),
  projects: z.array(projectSchema),
  languages: z.array(
    z.object({
      name: z.string().min(1),
      bytes: z.number().nonnegative(),
      percent: z.number().min(0).max(100),
    })
  ),
  contributions: contributionsSchema.optional(),
  sections: z.array(sectionSchema),
  templateId: z.enum(['minimal', 'bento', 'terminal']),
  theme: z.object({
    accent: z.string().min(1),
    mode: z.enum(['light', 'dark']),
    fontPair: z.string().min(1),
  }),
  lastSyncedAt: z.string().optional(),
});

export const snapshotRepoSchema = z.object({
  id: z.number().int(),
  name: z.string().min(1),
  description: z.string().nullable(),
  homepage: z.string().nullable(),
  stars: z.number().int().nonnegative(),
  forks: z.number().int().nonnegative(),
  language: z.string().nullable(),
  topics: z.array(z.string()),
  isFork: z.boolean(),
  archived: z.boolean(),
  size: z.number().int().nonnegative(),
  pushedAt: z.string(),
  readmeExcerpt: z.string().nullable(),
  etag: z.string().nullable(),
});

export const snapshotDataSchema = z.object({
  githubUsername: z.string().min(1),
  profile: profileSchema.extend({
    bio: z.string().nullable().optional(),
  }),
  repos: z.array(snapshotRepoSchema),
  languages: z.record(z.string(), z.number().nonnegative()),
  contributions: contributionsSchema.optional(),
  etags: z.record(z.string(), z.string()),
  fetchedAt: z.string(),
  expiresAt: z.string(),
});
