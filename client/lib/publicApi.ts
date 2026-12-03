import type { PortfolioData } from '@shared/types';
import fixturePortfolio from '@shared/fixtures/portfolio.json';

export interface TemplateCatalogItem {
  id: 'minimal' | 'bento' | 'terminal';
  name: string;
  description: string;
  defaultMode: 'light' | 'dark';
  defaultAccent: string;
  defaultFontPair: string;
}

export interface PublishedSlugSummary {
  slug: string;
  updatedAt?: string;
}

export class PublicApiError extends Error {
  status: number;
  code: string;
  retryAfterMinutes?: number;

  constructor(
    message: string,
    status: number,
    code: string,
    retryAfterMinutes?: number
  ) {
    super(message);
    this.name = 'PublicApiError';
    this.status = status;
    this.code = code;
    this.retryAfterMinutes = retryAfterMinutes;
  }
}

type ApiEnvelope<T> =
  | { success: true; data: T; message?: string }
  | {
      success: false;
      error: {
        code: string;
        message: string;
        details?: Record<string, unknown>;
      };
    };

export const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === 'true';

function getApiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');
}

/** GitHub username validation: 1..39 chars, alphanumeric or single internal hyphens. */
const GITHUB_USER_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

export function validateGitHubUsername(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = raw.trim().replace(/^@/, '');
  if (!normalized) {
    return { valid: false, normalized, error: 'Please enter a GitHub username.' };
  }
  if (normalized.length > 39) {
    return {
      valid: false,
      normalized,
      error: 'GitHub usernames must be 39 characters or fewer.',
    };
  }
  if (!GITHUB_USER_RE.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Use only letters, numbers, and single hyphens (no leading or trailing hyphen).',
    };
  }
  return { valid: true, normalized };
}

export function getResumePdfUrl(slug: string): string {
  const encoded = encodeURIComponent(slug);
  const apiBase = getApiBase();
  if (!USE_MOCK && apiBase) {
    return `${apiBase}/public/portfolios/${encoded}/resume.pdf`;
  }
  return `/u/${encoded}/resume.pdf`;
}

const DEFAULT_TEMPLATES: TemplateCatalogItem[] = [
  {
    id: 'minimal',
    name: 'Minimal',
    description: 'Editorial white single-column layout with serif headings and generous whitespace.',
    defaultMode: 'light',
    defaultAccent: '#4F46E5',
    defaultFontPair: 'fraunces-dm',
  },
  {
    id: 'bento',
    name: 'Bento',
    description: 'Asymmetric grid of rounded gradient cards with integrated language and contribution visuals.',
    defaultMode: 'dark',
    defaultAccent: '#4F46E5',
    defaultFontPair: 'jakarta-dm',
  },
  {
    id: 'terminal',
    name: 'Terminal',
    description: 'Monospace dark shell with typed-text hero, blinking cursor, and file-style project viewer.',
    defaultMode: 'dark',
    defaultAccent: '#A3E635',
    defaultFontPair: 'jetbrains-mono',
  },
];

function getMockPortfolioVariants(): Record<string, PortfolioData> {
  const base = fixturePortfolio as PortfolioData;
  return {
    [base.slug.toLowerCase()]: {
      ...base,
      status: 'PUBLISHED',
    },
    'demo-minimal': {
      ...base,
      slug: 'demo-minimal',
      status: 'PUBLISHED',
      templateId: 'minimal',
      theme: { accent: '#4F46E5', mode: 'light', fontPair: 'fraunces-dm' },
    },
    'demo-bento': {
      ...base,
      slug: 'demo-bento',
      status: 'PUBLISHED',
      templateId: 'bento',
      theme: { accent: '#4F46E5', mode: 'dark', fontPair: 'jakarta-dm' },
    },
    'demo-terminal': {
      ...base,
      slug: 'demo-terminal',
      status: 'PUBLISHED',
      templateId: 'terminal',
      theme: { accent: '#A3E635', mode: 'dark', fontPair: 'jetbrains-mono' },
    },
  };
}

/**
 * Fetches a single public portfolio by slug.
 * Returns null when missing, DRAFT, or TAKEN_DOWN so /u/[slug] triggers Next.js notFound() (404, never 403).
 */
export async function getPublicPortfolio(slug: string): Promise<PortfolioData | null> {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return null;

  if (USE_MOCK) {
    const mockMap = getMockPortfolioVariants();
    const match = mockMap[normalized];
    if (!match || match.status !== 'PUBLISHED') {
      return null;
    }
    return match;
  }

  const apiBase = getApiBase();
  if (!apiBase) return null;

  try {
    const res = await fetch(
      `${apiBase}/public/portfolios/${encodeURIComponent(normalized)}`,
      {
        headers: { Accept: 'application/json' },
        // Always fetch fresh published state on SSR so unpublish/takedown takes effect immediately
        cache: 'no-store',
      }
    );

    if (res.status === 404 || res.status === 403) {
      return null;
    }

    if (!res.ok) {
      return null;
    }

    const body = (await res.json()) as ApiEnvelope<PortfolioData>;
    if (!body.success || body.data.status !== 'PUBLISHED') {
      return null;
    }
    return body.data;
  } catch {
    return null;
  }
}

/**
 * Calls POST /api/v1/preview to generate an unsaved preview portfolio.
 * Honors NEXT_PUBLIC_USE_MOCK=true and supports deterministic error handles in mock mode
 * ("notfound", "ratelimit", "down") so every UI error branch can be tested offline.
 */
export async function runPreview(username: string): Promise<PortfolioData> {
  const validation = validateGitHubUsername(username);
  if (!validation.valid) {
    throw new PublicApiError(
      validation.error || 'Invalid GitHub username.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const cleanUser = validation.normalized;

  if (USE_MOCK) {
    await new Promise((resolve) => setTimeout(resolve, 650));
    const lower = cleanUser.toLowerCase();

    if (lower === 'notfound' || lower === '404-user') {
      throw new PublicApiError(
        `GitHub user "@${cleanUser}" was not found. Check the spelling and try again.`,
        404,
        'GITHUB_USER_NOT_FOUND'
      );
    }
    if (lower === 'ratelimit' || lower === '429-limit') {
      throw new PublicApiError(
        'Preview rate limit exceeded for your IP address.',
        429,
        'RATE_LIMITED',
        15
      );
    }
    if (lower === 'down' || lower === 'github-down') {
      throw new PublicApiError(
        'GitHub is temporarily unreachable. Please try again shortly.',
        503,
        'GITHUB_UNAVAILABLE'
      );
    }

    const base = fixturePortfolio as PortfolioData;
    return {
      ...base,
      slug: lower,
      status: 'READY',
      profile: {
        ...base.profile,
        username: cleanUser,
        githubUrl: `https://github.com/${cleanUser}`,
      },
      lastSyncedAt: new Date().toISOString(),
    };
  }

  const apiBase = getApiBase();
  if (!apiBase) {
    throw new PublicApiError(
      'NEXT_PUBLIC_API_URL is not configured.',
      500,
      'CONFIG_ERROR'
    );
  }

  let res: Response;
  try {
    res = await fetch(`${apiBase}/preview`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ username: cleanUser }),
    });
  } catch {
    throw new PublicApiError(
      'Could not reach the portfolio service or GitHub right now. Please try again.',
      503,
      'GITHUB_UNAVAILABLE'
    );
  }

  let body: ApiEnvelope<PortfolioData> | null = null;
  try {
    body = (await res.json()) as ApiEnvelope<PortfolioData>;
  } catch {
    body = null;
  }

  if (!res.ok || !body || !body.success) {
    const code = body && !body.success ? body.error.code : 'INTERNAL_ERROR';
    const message =
      body && !body.success
        ? body.error.message
        : 'Unable to generate preview right now.';
    const retryAfterHeader = res.headers.get('Retry-After');
    const detailsMinutes =
      body && !body.success && typeof body.error.details?.retryAfterMinutes === 'number'
        ? body.error.details.retryAfterMinutes
        : undefined;
    const retryMinutes =
      detailsMinutes ??
      (retryAfterHeader ? Math.max(1, Math.ceil(Number(retryAfterHeader) / 60)) : undefined);

    throw new PublicApiError(message, res.status, code, retryMinutes);
  }

  return body.data;
}

/** Fetches template metadata from GET /api/v1/templates (falls back to built-in list in mock mode). */
export async function getTemplates(): Promise<TemplateCatalogItem[]> {
  if (USE_MOCK) {
    return DEFAULT_TEMPLATES;
  }

  const apiBase = getApiBase();
  if (!apiBase) return DEFAULT_TEMPLATES;

  try {
    const res = await fetch(`${apiBase}/templates`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 300 },
    });
    if (!res.ok) return DEFAULT_TEMPLATES;
    const body = (await res.json()) as ApiEnvelope<TemplateCatalogItem[]>;
    if (!body.success || !Array.isArray(body.data) || body.data.length === 0) {
      return DEFAULT_TEMPLATES;
    }
    return body.data;
  } catch {
    return DEFAULT_TEMPLATES;
  }
}

/** Lists published portfolio slugs for dynamic sitemap.ts generation. */
export async function getPublishedSlugs(): Promise<PublishedSlugSummary[]> {
  if (USE_MOCK) {
    return Object.values(getMockPortfolioVariants()).map((p) => ({
      slug: p.slug,
      updatedAt: p.lastSyncedAt,
    }));
  }

  const apiBase = getApiBase();
  if (!apiBase) return [];

  try {
    const res = await fetch(`${apiBase}/public/portfolios?limit=100`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 300 },
    });
    if (!res.ok) return [];
    const body = (await res.json()) as ApiEnvelope<{
      items?: Array<{ slug: string; updatedAt?: string; lastSyncedAt?: string }>;
    }>;
    if (!body.success || !Array.isArray(body.data?.items)) return [];
    return body.data.items.map((item) => ({
      slug: item.slug,
      updatedAt: item.updatedAt || item.lastSyncedAt,
    }));
  } catch {
    return [];
  }
}
