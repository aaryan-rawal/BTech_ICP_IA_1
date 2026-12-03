import DOMPurify from 'dompurify';

export interface SafeTextProps {
  text: string | null | undefined;
  className?: string;
  as?: 'span' | 'p';
}

/**
 * Strips any HTML tags from untrusted GitHub or AI-generated strings so content
 * is rendered strictly as plain React text nodes (never raw dangerouslySetInnerHTML).
 * Uses DOMPurify on the client and a deterministic tag stripper during SSR so hydration matches.
 */
export function sanitizePlainText(input: string | null | undefined): string {
  if (!input) return '';
  const stripped =
    typeof window !== 'undefined' && typeof DOMPurify.sanitize === 'function'
      ? DOMPurify.sanitize(input, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] })
      : input.replace(/<[^>]*>/g, '');

  return stripped.replace(/\s+/g, ' ').trim();
}

/** Prevents javascript: or data: URL injection in user/GitHub-provided links. */
export function sanitizeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(
      trimmed.startsWith('http://') ||
        trimmed.startsWith('https://') ||
        trimmed.startsWith('mailto:')
        ? trimmed
        : `https://${trimmed}`
    );
    if (
      parsed.protocol === 'http:' ||
      parsed.protocol === 'https:' ||
      parsed.protocol === 'mailto:'
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function SafeText({ text, className, as = 'span' }: SafeTextProps) {
  const clean = sanitizePlainText(text);
  if (as === 'p') {
    return <p className={className}>{clean}</p>;
  }
  return <span className={className}>{clean}</span>;
}
