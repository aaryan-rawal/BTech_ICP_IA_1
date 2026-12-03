import { readmeQuality } from './readme.service.js';

export const SCORE_WEIGHTS = Object.freeze({
  STARS: 30,
  RECENCY: 25,
  README: 20,
  HOMEPAGE: 15,
  TOPICS: 10,
});

const MS_PER_DAY = 1000 * 60 * 60 * 24;
const FULL_RECENCY_DAYS = 30;
const ZERO_RECENCY_DAYS = 730; // 2 years

export function isExcludedRepo(repo) {
  if (!repo) return true;
  return Boolean(repo.isFork || repo.archived || repo.size === 0 || repo.size == null);
}

/**
 * Recency factor in [0, 1]: 1.0 if pushed < 30 days ago, linear decay to 0 at 2 years (730 days).
 */
export function recencyFactor(pushedAt, nowMs = Date.now()) {
  if (!pushedAt) return 0;
  const pushedMs = new Date(pushedAt).getTime();
  if (Number.isNaN(pushedMs)) return 0;

  const ageDays = Math.max(0, (nowMs - pushedMs) / MS_PER_DAY);
  if (ageDays <= FULL_RECENCY_DAYS) return 1;
  if (ageDays >= ZERO_RECENCY_DAYS) return 0;

  return 1 - (ageDays - FULL_RECENCY_DAYS) / (ZERO_RECENCY_DAYS - FULL_RECENCY_DAYS);
}

function starsComponent(stars = 0) {
  const safeStars = Math.max(0, Number(stars) || 0);
  const normalized = Math.min(1, Math.log10(safeStars + 1) / Math.log10(101));
  return SCORE_WEIGHTS.STARS * normalized;
}

/**
 * Fast pre-score without fetching READMEs (used to select top candidates).
 */
export function prescore(repo, options = {}) {
  if (isExcludedRepo(repo)) return 0;
  const nowMs = options.now ?? Date.now();

  const starsScore = starsComponent(repo.stars);
  const recencyScore = SCORE_WEIGHTS.RECENCY * recencyFactor(repo.pushedAt, nowMs);
  const homepageScore = repo.homepage && String(repo.homepage).trim() ? SCORE_WEIGHTS.HOMEPAGE : 0;
  const topicsScore = Array.isArray(repo.topics) && repo.topics.length > 0 ? SCORE_WEIGHTS.TOPICS : 0;

  const total = starsScore + recencyScore + homepageScore + topicsScore;
  return Math.round(total * 100) / 100;
}

export function scoreRepo(repo, options = {}) {
  const nowMs = options.now ?? Date.now();
  const base = prescore(repo, { now: nowMs });
  const quality = readmeQuality(repo.readmeExcerpt || '');
  const total = base + SCORE_WEIGHTS.README * quality;
  return Math.round(total * 100) / 100;
}

/**
 * Filters out excluded repos (fork, archived, size === 0), computes scores,
 * and sorts descending by score (ties broken by newer pushedAt).
 */
export function scoreRepos(repos = [], options = {}) {
  if (!Array.isArray(repos)) return [];
  const nowMs = options.now ?? Date.now();

  const scored = repos
    .filter((repo) => !isExcludedRepo(repo))
    .map((repo) => ({
      ...repo,
      score: scoreRepo(repo, { now: nowMs }),
    }));

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const aPush = new Date(a.pushedAt || 0).getTime() || 0;
    const bPush = new Date(b.pushedAt || 0).getTime() || 0;
    if (bPush !== aPush) return bPush - aPush;
    return (b.stars || 0) - (a.stars || 0);
  });

  return scored;
}
