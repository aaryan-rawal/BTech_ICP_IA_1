const MAX_README_CHARS = 6000;

const BADGE_URL_PATTERN =
  /(img\.shields\.io|shields\.io|badgen\.net|badge\.fury\.io|codecov\.io|coveralls\.io|travis-ci\.(org|com)|circleci\.com|david-dm\.org|sonarcloud\.io|vercel\.com\/button|github\.com\/[^/\s]+\/[^/\s]+\/actions\/workflows\/[^/\s]+\/badge\.svg|\/badge\.svg(\?|$))/i;

const HTML_ENTITY_MAP = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
};

export function stripHtml(input) {
  if (!input || typeof input !== 'string') return '';
  return input
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/gi, (m) => HTML_ENTITY_MAP[m.toLowerCase()] || ' ');
}

function stripBadges(markdown) {
  let out = markdown;

  // Linked markdown image badges: [![alt](imgUrl)](linkUrl)
  out = out.replace(/\[!\[[^\]]*\]\(([^)]+)\)\]\([^)]+\)/g, (match, imgUrl) => {
    if (BADGE_URL_PATTERN.test(imgUrl) || /badge/i.test(match)) {
      return '';
    }
    return match;
  });

  // Standalone markdown images that point to known badge providers
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (match, alt, imgUrl) => {
    if (BADGE_URL_PATTERN.test(imgUrl) || /\b(build|coverage|license|npm|version|downloads|ci|status)\b/i.test(alt) && /svg/i.test(imgUrl)) {
      return '';
    }
    return match;
  });

  // Reference-style badge links: [![alt][ref]][link]
  out = out.replace(/\[!\[[^\]]*\]\[[^\]]*\]\]\[[^\]]*\]/g, '');

  return out;
}

/**
 * Strips badges, HTML tags, and excessive whitespace, then trims to 6000 chars.
 */
export function cleanReadme(text) {
  if (!text || typeof text !== 'string') return '';

  let cleaned = text.replace(/\r\n?/g, '\n');

  // Remove linked HTML badge anchors before general HTML stripping
  cleaned = cleaned.replace(/<a\b[^>]*>\s*<img\b[^>]*>\s*<\/a>/gi, ' ');
  cleaned = stripBadges(cleaned);
  cleaned = stripHtml(cleaned);

  // Collapse runs of spaces/tabs on each line while preserving newlines
  cleaned = cleaned
    .split('\n')
    .map((line) => line.replace(/[ \t]{2,}/g, ' ').trimEnd())
    .join('\n');

  // Collapse 3+ consecutive newlines to 2
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n').trim();

  if (cleaned.length > MAX_README_CHARS) {
    cleaned = cleaned.slice(0, MAX_README_CHARS).trim();
  }

  return cleaned;
}

/**
 * Evaluates README quality in [0, 1] across length, headings, images, and setup/install sections.
 */
export function readmeQuality(text) {
  if (!text || typeof text !== 'string') return 0;

  const cleaned = cleanReadme(text);
  if (!cleaned) return 0;

  // 1. Length signal (0..0.35), saturating around 1500 chars
  const lengthScore = Math.min(1, cleaned.length / 1500) * 0.35;

  // 2. Headings signal (0..0.25)
  const headings = cleaned.match(/^\s{0,3}#{1,6}\s+\S+/gm) || [];
  let headingsScore = 0;
  if (headings.length >= 3) headingsScore = 0.25;
  else if (headings.length === 2) headingsScore = 0.18;
  else if (headings.length === 1) headingsScore = 0.1;

  // 3. Images signal (0..0.15) using non-badge markdown images remaining after cleaning
  const hasContentImage = /!\[[^\]]*\]\(([^)]+)\)/.test(cleaned);
  const imageScore = hasContentImage ? 0.15 : 0;

  // 4. Setup / Install / Usage section signal (0..0.25)
  const hasSetupSection =
    /(^|\n)\s{0,3}#{1,6}\s+.*\b(install|installation|setup|getting started|quick start|quickstart|usage|run locally)\b/im.test(
      cleaned
    ) ||
    /\b(npm install|npm i |yarn add|pnpm add|pip install|cargo install|go install|docker compose|docker run)\b/i.test(
      cleaned
    );
  const setupScore = hasSetupSection ? 0.25 : 0;

  const total = Math.min(1, Math.max(0, lengthScore + headingsScore + imageScore + setupScore));
  return Math.round(total * 10000) / 10000;
}

const ENGLISH_STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'into',
  'your',
  'you',
  'are',
  'is',
  'to',
  'of',
  'in',
  'on',
  'as',
  'by',
  'or',
  'an',
  'a',
  'install',
  'usage',
  'build',
  'run',
  'project',
  'library',
  'api',
  'cli',
]);

/**
 * Heuristic check to flag missing or non-English READMEs without network calls.
 */
export function isLikelyEnglish(text) {
  if (!text || typeof text !== 'string') return false;

  // Strip fenced code blocks and URLs before checking natural language prose
  const prose = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .trim();

  if (prose.length < 30) return false;

  const nonAsciiLetters = (prose.match(/[^\u0000-\u007F]/g) || []).length;
  const allLetters = (prose.match(/[A-Za-z\u00C0-\u024F\u0400-\uFFFF]/g) || []).length;

  if (allLetters === 0) return false;
  if (nonAsciiLetters / allLetters > 0.25) return false;

  const words = prose.toLowerCase().match(/\b[a-z]{1,20}\b/g) || [];
  if (words.length < 8) return true;

  let stopHits = 0;
  for (const w of words) {
    if (ENGLISH_STOPWORDS.has(w)) stopHits += 1;
  }

  return stopHits / words.length >= 0.05;
}
