import mongoose from 'mongoose';
import { Octokit } from '@octokit/rest';
import { graphql } from '@octokit/graphql';
import ApiError from '../utils/ApiError.js';
import Snapshot from '../models/Snapshot.js';
import ApiQuota from '../models/ApiQuota.js';
import { prescore } from './score.service.js';

const MAX_REPO_PAGES = 3; // 100/page -> cap scoring to 300 most recent repos
const REPOS_PER_PAGE = 100;
const TOP_CANDIDATE_LIMIT = 12;
const README_MAX_CHARS = 6000;
const CONCURRENCY_LIMIT = 4;

function getSnapshotTtlHours() {
  const parsed = Number(process.env.SNAPSHOT_TTL_HOURS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 24;
}

function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

// MongoDB object keys must never contain dots (.) or invalid field characters
function toSafeKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\./g, '_')
    .replace(/[^a-z0-9_-]/g, '_');
}

function sanitizeEtagsMap(rawEtags) {
  if (!rawEtags || typeof rawEtags !== 'object') return {};
  const clean = {};
  for (const [k, v] of Object.entries(rawEtags)) {
    if (typeof v === 'string' && v.length > 0) {
      clean[toSafeKey(k)] = v;
    }
  }
  return clean;
}

function resolveToken(userToken) {
  if (userToken) {
    return { token: userToken, tokenType: 'OAUTH' };
  }
  if (process.env.GITHUB_APP_TOKEN) {
    return { token: process.env.GITHUB_APP_TOKEN, tokenType: 'APP' };
  }
  return { token: null, tokenType: 'UNAUTHENTICATED' };
}

export function createJobTracker({ token = null, forceRefresh = false } = {}) {
  const resolved = resolveToken(token);

  const octokit = new Octokit({
    auth: resolved.token || undefined,
    userAgent: 'gh-portfolio-generator/1.0',
  });

  const graphqlClient = graphql.defaults({
    headers: resolved.token
      ? { authorization: `bearer ${resolved.token}`, 'user-agent': 'gh-portfolio-generator/1.0' }
      : { 'user-agent': 'gh-portfolio-generator/1.0' },
  });

  return {
    githubCalls: 0,
    cacheHits: 0,
    token: resolved.token,
    tokenType: resolved.tokenType,
    forceRefresh: Boolean(forceRefresh),
    etags: {},
    octokit,
    graphqlClient,
  };
}

async function recordQuotaSample({ remaining, limit = null, resetAt }, tracker) {
  if (!isDbConnected()) return;
  if (!Number.isFinite(remaining) || !(resetAt instanceof Date) || Number.isNaN(resetAt.getTime())) {
    return;
  }

  try {
    await ApiQuota.create({
      tokenType: tracker.tokenType || 'UNAUTHENTICATED',
      remaining,
      limit: Number.isFinite(limit) ? limit : null,
      resetAt,
      sampledAt: new Date(),
    });
  } catch (err) {
    console.warn('[github.service] Failed to record ApiQuota sample:', err.message);
  }
}

async function recordQuotaFromHeaders(headers, tracker) {
  if (!headers) return;
  const remainingRaw = headers['x-ratelimit-remaining'];
  const resetRaw = headers['x-ratelimit-reset'];
  if (remainingRaw === undefined || resetRaw === undefined) return;

  const remaining = Number(remainingRaw);
  const limitRaw = headers['x-ratelimit-limit'];
  const limit = limitRaw !== undefined ? Number(limitRaw) : null;
  const resetEpoch = Number(resetRaw);

  if (!Number.isFinite(remaining) || !Number.isFinite(resetEpoch)) return;
  await recordQuotaSample(
    {
      remaining,
      limit,
      resetAt: new Date(resetEpoch * 1000),
    },
    tracker
  );
}

function isRateLimitError(err) {
  const status = err?.status;
  if (status === 429) return true;
  if (status === 403) {
    const remaining = err?.response?.headers?.['x-ratelimit-remaining'];
    const msg = String(err?.message || '').toLowerCase();
    return remaining === '0' || msg.includes('rate limit') || msg.includes('abuse');
  }
  return false;
}

function buildRateLimitError(err) {
  const headers = err?.response?.headers || {};
  const resetEpoch = Number(headers['x-ratelimit-reset'] || 0);
  const resetAt =
    resetEpoch > 0 ? new Date(resetEpoch * 1000) : new Date(Date.now() + 15 * 60 * 1000);
  const minutesRemaining = Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 60000));

  return new ApiError(
    429,
    'GITHUB_RATE_LIMITED',
    `GitHub API rate limit exceeded. Try again in ${minutesRemaining} minute${
      minutesRemaining === 1 ? '' : 's'
    }.`,
    {
      minutesRemaining,
      resetAt: resetAt.toISOString(),
    }
  );
}

// Single wrapper for every GitHub API call (REST & GraphQL)
async function callGitHub(tracker, { etagKey = null, cachedValue = null, requestFn }) {
  const safeKey = etagKey ? toSafeKey(etagKey) : null;
  const storedEtag = safeKey ? tracker.etags?.[safeKey] || null : null;
  const headers = storedEtag ? { 'If-None-Match': storedEtag } : {};

  try {
    const response = await requestFn(headers);
    tracker.githubCalls += 1;

    const newEtag = response?.headers?.etag || null;
    if (newEtag && safeKey) {
      tracker.etags[safeKey] = newEtag;
    }

    await recordQuotaFromHeaders(response?.headers, tracker);

    return {
      status: response?.status || 200,
      data: response?.data,
      etag: newEtag,
      fromCache: false,
    };
  } catch (err) {
    if (err?.status === 304) {
      // 304 Not Modified costs zero GitHub rate-limit quota
      tracker.cacheHits += 1;
      await recordQuotaFromHeaders(err?.response?.headers, tracker);
      return {
        status: 304,
        data: cachedValue,
        etag: storedEtag,
        fromCache: true,
      };
    }

    if (isRateLimitError(err)) {
      await recordQuotaFromHeaders(
        {
          ...(err?.response?.headers || {}),
          'x-ratelimit-remaining': '0',
        },
        tracker
      );
      throw buildRateLimitError(err);
    }

    throw err;
  }
}

async function findCaseSuggestion(username, tracker) {
  try {
    const res = await callGitHub(tracker, {
      etagKey: null,
      requestFn: () =>
        tracker.octokit.rest.search.users({
          q: `${username} in:login`,
          per_page: 5,
        }),
    });

    const items = res?.data?.items || [];
    const exactCaseDiff = items.find(
      (u) => u.login && u.login.toLowerCase() === username.toLowerCase() && u.login !== username
    );
    return exactCaseDiff ? exactCaseDiff.login : null;
  } catch {
    return null;
  }
}

function mapProfile(raw) {
  const displayName = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : raw.login;
  return {
    name: displayName,
    username: raw.login,
    avatarUrl: raw.avatar_url,
    location: raw.location || undefined,
    blog: raw.blog || undefined,
    followers: raw.followers ?? 0,
    publicRepos: raw.public_repos ?? 0,
    githubUrl: raw.html_url,
    bio: raw.bio ?? null,
  };
}

function mapRepo(raw) {
  return {
    id: raw.id,
    name: raw.name,
    description: raw.description ?? null,
    homepage: raw.homepage ? String(raw.homepage).trim() || null : null,
    stars: raw.stargazers_count ?? 0,
    forks: raw.forks_count ?? 0,
    language: raw.language ?? null,
    topics: Array.isArray(raw.topics) ? raw.topics : [],
    isFork: Boolean(raw.fork),
    archived: Boolean(raw.archived),
    size: raw.size ?? 0,
    pushedAt: raw.pushed_at || raw.updated_at || new Date().toISOString(),
    readmeExcerpt: null,
    etag: null,
  };
}

export async function getProfile(username, tracker, cachedProfile = null) {
  const cleanUsername = String(username || '').trim();
  const etagKey = `profile_${toSafeKey(cleanUsername)}`;

  try {
    const result = await callGitHub(tracker, {
      etagKey,
      cachedValue: cachedProfile,
      requestFn: (headers) =>
        tracker.octokit.rest.users.getByUsername({
          username: cleanUsername,
          headers,
        }),
    });

    if (result.fromCache && cachedProfile) {
      return cachedProfile;
    }

    return mapProfile(result.data);
  } catch (err) {
    if (err?.status === 404) {
      const suggestion = await findCaseSuggestion(cleanUsername, tracker);
      const hint = suggestion ? ` Did you mean "${suggestion}"?` : '';
      throw new ApiError(
        404,
        'GITHUB_USER_NOT_FOUND',
        `GitHub user "${cleanUsername}" was not found.${hint}`,
        suggestion ? { suggestion } : undefined
      );
    }
    throw err;
  }
}

export async function listRepos(username, tracker, cachedRepos = []) {
  const cleanUsername = String(username || '').trim();
  const allRepos = [];

  for (let page = 1; page <= MAX_REPO_PAGES; page += 1) {
    const sliceStart = (page - 1) * REPOS_PER_PAGE;
    const cachedSlice = Array.isArray(cachedRepos)
      ? cachedRepos.slice(sliceStart, sliceStart + REPOS_PER_PAGE)
      : [];

    const result = await callGitHub(tracker, {
      etagKey: `repos_p${page}`,
      cachedValue: cachedSlice,
      requestFn: (headers) =>
        tracker.octokit.rest.repos.listForUser({
          username: cleanUsername,
          type: 'owner',
          sort: 'pushed',
          direction: 'desc',
          per_page: REPOS_PER_PAGE,
          page,
          headers,
        }),
    });

    const pageItems = result.fromCache
      ? cachedSlice
      : Array.isArray(result.data)
      ? result.data.map(mapRepo)
      : [];

    allRepos.push(...pageItems);

    if (pageItems.length < REPOS_PER_PAGE) {
      break;
    }
  }

  return allRepos.slice(0, MAX_REPO_PAGES * REPOS_PER_PAGE);
}

export async function getReadme(owner, repo, tracker, cachedReadme = null) {
  const etagKey = `readme_${toSafeKey(owner)}_${toSafeKey(repo)}`;

  try {
    const result = await callGitHub(tracker, {
      etagKey,
      cachedValue: cachedReadme,
      requestFn: (headers) =>
        tracker.octokit.rest.repos.getReadme({
          owner,
          repo,
          headers,
        }),
    });

    if (result.fromCache) {
      return {
        content: cachedReadme,
        etag: result.etag,
      };
    }

    const encoded = result.data?.content;
    if (!encoded) {
      return { content: null, etag: result.etag };
    }

    const decoded = Buffer.from(encoded, 'base64').toString('utf8');
    return {
      content: decoded.slice(0, README_MAX_CHARS),
      etag: result.etag,
    };
  } catch (err) {
    if (err?.status === 404) {
      return { content: null, etag: null };
    }
    throw err;
  }
}

export async function getLanguages(owner, repo, tracker, cachedLanguages = null) {
  const etagKey = `languages_${toSafeKey(owner)}_${toSafeKey(repo)}`;

  try {
    const result = await callGitHub(tracker, {
      etagKey,
      cachedValue: cachedLanguages,
      requestFn: (headers) =>
        tracker.octokit.rest.repos.listLanguages({
          owner,
          repo,
          headers,
        }),
    });

    if (result.fromCache) {
      return cachedLanguages || {};
    }

    return result.data && typeof result.data === 'object' ? result.data : {};
  } catch (err) {
    if (err?.status === 404) {
      return {};
    }
    throw err;
  }
}

export async function getContributions(username, tracker) {
  if (!tracker.token) {
    return undefined;
  }

  const query = `
    query($login: String!) {
      user(login: $login) {
        contributionsCollection {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
      }
      rateLimit {
        limit
        remaining
        resetAt
      }
    }
  `;

  try {
    const result = await callGitHub(tracker, {
      etagKey: null,
      requestFn: async () => {
        const data = await tracker.graphqlClient(query, { login: username });
        return { status: 200, data, headers: {} };
      },
    });

    const rateInfo = result.data?.rateLimit;
    if (rateInfo) {
      await recordQuotaSample(
        {
          remaining: Number(rateInfo.remaining),
          limit: Number(rateInfo.limit),
          resetAt: new Date(rateInfo.resetAt),
        },
        tracker
      );
    }

    const calendar = result.data?.user?.contributionsCollection?.contributionCalendar;
    if (!calendar) return undefined;

    return {
      total: calendar.totalContributions ?? 0,
      weeks: (calendar.weeks || []).map((week) => ({
        days: (week.contributionDays || []).map((day) => ({
          date: day.date,
          count: day.contributionCount ?? 0,
        })),
      })),
    };
  } catch (err) {
    if (err instanceof ApiError && err.code === 'GITHUB_RATE_LIMITED') {
      throw err;
    }
    console.warn(`[github.service] GraphQL contributions skipped for ${username}:`, err.message);
    return undefined;
  }
}

async function runWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;

  async function next() {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => next());
  await Promise.all(workers);
  return results;
}

function defaultSelectCandidates(repos) {
  return repos
    .filter((repo) => !repo.isFork && !repo.archived && repo.size > 0)
    .sort((a, b) => prescore(b) - prescore(a))
    .slice(0, TOP_CANDIDATE_LIMIT);
}

function toSnapshotData(doc) {
  return {
    githubUsername: doc.githubUsername,
    profile: doc.profile,
    repos: doc.repos || [],
    languages: doc.languages || {},
    contributions: doc.contributions || undefined,
    etags: sanitizeEtagsMap(doc.etags),
    fetchedAt: doc.fetchedAt ? new Date(doc.fetchedAt).toISOString() : new Date().toISOString(),
    expiresAt: doc.expiresAt ? new Date(doc.expiresAt).toISOString() : new Date().toISOString(),
  };
}

export async function getOrCreateSnapshot(
  username,
  {
    force = false,
    token = null,
    tracker: externalTracker = null,
    persist = true,
    selectCandidates = defaultSelectCandidates,
    onStep = () => {},
  } = {}
) {
  const cleanUsername = String(username || '').trim();
  const normalizedUsername = cleanUsername.toLowerCase();
  const tracker = externalTracker || createJobTracker({ token, forceRefresh: force });
  const ttlHours = getSnapshotTtlHours();
  const ttlMs = ttlHours * 60 * 60 * 1000;

  let existingDoc = null;
  if (isDbConnected()) {
    existingDoc = await Snapshot.findOne({ githubUsername: normalizedUsername }).lean();
  }

  const isFresh =
    existingDoc &&
    existingDoc.fetchedAt &&
    existingDoc.expiresAt &&
    new Date(existingDoc.expiresAt).getTime() > Date.now() &&
    Date.now() - new Date(existingDoc.fetchedAt).getTime() < ttlMs;

  // Return fresh snapshot with ZERO GitHub calls
  if (!force && !tracker.forceRefresh && isFresh) {
    tracker.cacheHits += 1;
    const snapshot = toSnapshotData(existingDoc);
    const candidateEstimate = Math.min(TOP_CANDIDATE_LIMIT, snapshot.repos.length);

    onStep('FETCH_PROFILE', { status: 'running' });
    onStep('FETCH_PROFILE', { status: 'done', ms: 0, apiCalls: 0 });
    onStep('FETCH_REPOS', { status: 'running' });
    onStep('FETCH_REPOS', { status: 'done', ms: 0, count: snapshot.repos.length, apiCalls: 0 });
    onStep('FETCH_READMES', { status: 'running', done: 0, total: candidateEstimate, apiCalls: 0 });
    onStep('FETCH_READMES', {
      status: 'done',
      ms: 0,
      done: candidateEstimate,
      total: candidateEstimate,
      apiCalls: 0,
    });

    return {
      snapshot,
      snapshotId: existingDoc._id ? String(existingDoc._id) : null,
      fromCache: true,
    };
  }

  // Carry over stored ETags (with dot-free keys) so refreshes leverage 304 conditional requests
  if (existingDoc?.etags && typeof existingDoc.etags === 'object') {
    tracker.etags = { ...sanitizeEtagsMap(existingDoc.etags), ...sanitizeEtagsMap(tracker.etags) };
  }

  const cachedRepoById = new Map((existingDoc?.repos || []).map((r) => [r.id, r]));

  try {
    // 1. Fetch profile
    const tProfile = Date.now();
    onStep('FETCH_PROFILE', { status: 'running' });
    const callsBeforeProfile = tracker.githubCalls;
    const profile = await getProfile(cleanUsername, tracker, existingDoc?.profile || null);
    onStep('FETCH_PROFILE', {
      status: 'done',
      ms: Date.now() - tProfile,
      apiCalls: tracker.githubCalls - callsBeforeProfile,
    });

    // 2. Fetch paginated repos (up to 300 most recent)
    const tRepos = Date.now();
    onStep('FETCH_REPOS', { status: 'running' });
    const callsBeforeRepos = tracker.githubCalls;
    const repos = await listRepos(profile.username, tracker, existingDoc?.repos || []);
    onStep('FETCH_REPOS', {
      status: 'done',
      ms: Date.now() - tRepos,
      count: repos.length,
      apiCalls: tracker.githubCalls - callsBeforeRepos,
    });

    for (const repo of repos) {
      const prev = cachedRepoById.get(repo.id);
      if (prev) {
        repo.readmeExcerpt = prev.readmeExcerpt ?? null;
        repo.etag = prev.etag ?? null;
      }
    }

    // 3. Select top ~12 candidates and fetch READMEs + languages
    const candidates = (
      typeof selectCandidates === 'function' ? selectCandidates(repos) : defaultSelectCandidates(repos)
    ).slice(0, TOP_CANDIDATE_LIMIT);
    const totalCandidates = candidates.length;
    const tReadmes = Date.now();
    const callsBeforeReadmes = tracker.githubCalls;
    let completedCandidates = 0;

    onStep('FETCH_READMES', { status: 'running', done: 0, total: totalCandidates, apiCalls: 0 });

    const aggregatedLanguages = {};
    const repoById = new Map(repos.map((r) => [r.id, r]));

    await runWithConcurrency(candidates, CONCURRENCY_LIMIT, async (candidate) => {
      const prev = cachedRepoById.get(candidate.id);
      const [readmeRes, langMap] = await Promise.all([
        getReadme(profile.username, candidate.name, tracker, prev?.readmeExcerpt ?? null),
        getLanguages(profile.username, candidate.name, tracker, null),
      ]);

      const target = repoById.get(candidate.id) || candidate;
      target.readmeExcerpt = readmeRes.content;
      target.etag = readmeRes.etag;

      if (!target.isFork && langMap && typeof langMap === 'object') {
        for (const [langName, bytes] of Object.entries(langMap)) {
          const num = Number(bytes) || 0;
          if (num > 0) {
            aggregatedLanguages[langName] = (aggregatedLanguages[langName] || 0) + num;
          }
        }
      }

      completedCandidates += 1;
      onStep('FETCH_READMES', {
        status: 'running',
        done: completedCandidates,
        total: totalCandidates,
        apiCalls: tracker.githubCalls - callsBeforeReadmes,
      });
    });

    if (Object.keys(aggregatedLanguages).length === 0) {
      for (const repo of repos) {
        if (!repo.isFork && repo.language) {
          aggregatedLanguages[repo.language] =
            (aggregatedLanguages[repo.language] || 0) + Math.max(repo.size * 100, 100);
        }
      }
    }

    onStep('FETCH_READMES', {
      status: 'done',
      ms: Date.now() - tReadmes,
      done: totalCandidates,
      total: totalCandidates,
      apiCalls: tracker.githubCalls - callsBeforeReadmes,
    });

    // 4. Optional GraphQL contributions (requires token)
    const contributions = await getContributions(profile.username, tracker);

    const fetchedAt = new Date();
    const expiresAt = new Date(fetchedAt.getTime() + ttlMs);
    const cleanEtags = sanitizeEtagsMap(tracker.etags);

    const snapshotPayload = {
      githubUsername: profile.username.toLowerCase(),
      profile,
      repos,
      languages: aggregatedLanguages,
      contributions,
      etags: cleanEtags,
      fetchedAt: fetchedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
    };

    let snapshotId = existingDoc?._id ? String(existingDoc._id) : null;

    if (persist && isDbConnected()) {
      const saved = await Snapshot.findOneAndUpdate(
        { githubUsername: snapshotPayload.githubUsername },
        {
          $set: {
            githubUsername: snapshotPayload.githubUsername,
            profile: snapshotPayload.profile,
            repos: snapshotPayload.repos,
            languages: snapshotPayload.languages,
            contributions: snapshotPayload.contributions,
            etags: snapshotPayload.etags,
            fetchedAt,
            expiresAt,
          },
        },
        { upsert: true, new: true }
      ).lean();

      snapshotId = saved?._id ? String(saved._id) : snapshotId;
    }

    console.info(
      `[github.service] Snapshot ready for ${snapshotPayload.githubUsername} (calls=${tracker.githubCalls}, cacheHits=${tracker.cacheHits}, persist=${persist})`
    );

    return {
      snapshot: snapshotPayload,
      snapshotId,
      fromCache: false,
    };
  } catch (err) {
    if (err?.code === 'GITHUB_RATE_LIMITED' && existingDoc) {
      console.warn(`[github.service] Rate-limited; serving cached snapshot for ${normalizedUsername}`);
      tracker.cacheHits += 1;
      const snapshot = toSnapshotData(existingDoc);
      onStep('FETCH_PROFILE', { status: 'done', ms: 0, apiCalls: 0 });
      onStep('FETCH_REPOS', { status: 'done', ms: 0, count: snapshot.repos.length, apiCalls: 0 });
      onStep('FETCH_READMES', { status: 'done', ms: 0, done: 0, total: 0, apiCalls: 0 });
      return {
        snapshot,
        snapshotId: existingDoc._id ? String(existingDoc._id) : null,
        fromCache: true,
      };
    }

    if (err instanceof ApiError) {
      throw err;
    }
    throw new ApiError(502, 'GITHUB_API_ERROR', err?.message || 'Failed to fetch data from GitHub.');
  }
}
