import Generation from '../models/Generation.js';
import Portfolio from '../models/Portfolio.js';
import ApiError from '../utils/ApiError.js';
import { createJobTracker, getOrCreateSnapshot } from './github.service.js';
import { prescore, scoreRepos } from './score.service.js';
import { cleanReadme } from './readme.service.js';
import { describeProject, writeBio } from './ai.service.js';
import { buildPortfolio } from './portfolio.builder.js';

const CANDIDATE_FETCH_LIMIT = 12;
const FEATURED_LIMIT = 6;

function selectTopCandidates(repos) {
  return repos
    .filter((repo) => !repo.isFork && !repo.archived && repo.size > 0)
    .sort((a, b) => prescore(b) - prescore(a))
    .slice(0, CANDIDATE_FETCH_LIMIT);
}

function sanitizeSlug(raw) {
  let slug = String(raw || 'portfolio')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);

  if (slug.length < 3) {
    slug = `${slug}dev`.slice(0, 30);
  }
  return slug;
}

async function resolveUniqueSlug(desiredSlug, ownerId) {
  const base = sanitizeSlug(desiredSlug);
  const conflict = await Portfolio.findOne({
    slug: base,
    ownerId: { $ne: ownerId },
  })
    .select('_id')
    .lean();

  if (!conflict) return base;

  const suffix = `-${String(ownerId).slice(-4).toLowerCase()}`;
  const candidate = `${base.slice(0, 30 - suffix.length)}${suffix}`;
  const secondConflict = await Portfolio.findOne({
    slug: candidate,
    ownerId: { $ne: ownerId },
  })
    .select('_id')
    .lean();

  if (!secondConflict) return candidate;
  return `${base.slice(0, 23)}-${Date.now().toString(36).slice(-6)}`;
}

function upsertStep(steps, step, status, ms = 0, errorMsg = undefined) {
  const idx = steps.findIndex((s) => s.step === step);
  const entry = {
    step,
    status,
    ms,
    ...(errorMsg ? { error: errorMsg } : {}),
  };

  if (idx >= 0) {
    steps[idx] = entry;
  } else {
    steps.push(entry);
  }
}

async function executePipeline({
  username,
  token = null,
  force = false,
  persistSnapshot = true,
  emit = () => {},
  generationDoc = null,
}) {
  const tracker = createJobTracker({ token, forceRefresh: force });
  const steps = generationDoc ? [...(generationDoc.steps || [])] : [];
  let aiTokens = 0;

  const persistProgress = async () => {
    if (!generationDoc) return;
    generationDoc.steps = steps;
    generationDoc.githubCalls = tracker.githubCalls;
    generationDoc.cacheHits = tracker.cacheHits;
    generationDoc.aiTokens = aiTokens;
    await generationDoc.save();
  };

  const handleStep = (step, payload) => {
    emit('step', { step, ...payload });
    if (payload.status === 'running' || payload.status === 'done' || payload.status === 'error') {
      upsertStep(steps, step, payload.status, payload.ms || 0, payload.error);
    }
  };

  // 1-3. Fetch Profile, Repos, and top ~12 READMEs/Languages (Snapshot cache when persistSnapshot=true)
  const { snapshot, snapshotId } = await getOrCreateSnapshot(username, {
    force,
    token,
    tracker,
    persist: persistSnapshot,
    selectCandidates: selectTopCandidates,
    onStep: handleStep,
  });

  await persistProgress();

  // 4. Score non-excluded repos and select top 6 featured
  const scoredRepos = scoreRepos(snapshot.repos || []);
  const featured = scoredRepos.slice(0, FEATURED_LIMIT);

  // 5. AI Describe (featured 6 + bio; per-project error never fails the job)
  const tAi = Date.now();
  const projectDescriptions = new Map();
  handleStep('AI_DESCRIBE', { status: 'running', done: 0, total: featured.length });

  for (let i = 0; i < featured.length; i += 1) {
    const repo = featured[i];
    const cleaned = cleanReadme(repo.readmeExcerpt || '');

    try {
      const descResult = await describeProject(repo, cleaned);
      aiTokens += descResult?.tokens || 0;
      projectDescriptions.set(repo.id, {
        description: descResult.description,
        tags: descResult.tags,
        lowConfidence: Boolean(descResult.lowConfidence),
      });
    } catch (projectErr) {
      console.warn(`[generation.service] describeProject skipped for ${repo.name}:`, projectErr.message);
    }

    emit('step', {
      step: 'AI_DESCRIBE',
      status: 'running',
      done: i + 1,
      total: featured.length,
    });
  }

  const bioResult = await writeBio(snapshot.profile, featured);
  aiTokens += bioResult?.tokens || 0;

  handleStep('AI_DESCRIBE', {
    status: 'done',
    ms: Date.now() - tAi,
    done: featured.length,
    total: featured.length,
  });
  await persistProgress();

  // 6. Build PortfolioData
  const tBuild = Date.now();
  handleStep('BUILD', { status: 'running' });
  const portfolioData = buildPortfolio(snapshot, {
    scoredRepos,
    projectDescriptions,
    bioResult: {
      headline: bioResult.headline,
      bio: bioResult.bio,
    },
  });
  handleStep('BUILD', { status: 'done', ms: Date.now() - tBuild });
  await persistProgress();

  return {
    snapshot,
    snapshotId,
    portfolioData,
    featuredCount: portfolioData.projects.filter((p) => p.featured).length,
    tracker,
    aiTokens,
    steps,
  };
}

export async function runGeneration(
  { userId, username, token = null, generationId, force = false },
  emit = () => {}
) {
  if (!userId) {
    throw new ApiError(401, 'UNAUTHORIZED', 'User authentication is required.');
  }
  if (!generationId) {
    throw new ApiError(400, 'INVALID_GENERATION_ID', 'generationId is required.');
  }

  const generationDoc = await Generation.findById(generationId);
  if (!generationDoc) {
    throw new ApiError(404, 'GENERATION_NOT_FOUND', 'Generation job not found.');
  }

  let portfolio = await Portfolio.findOne({ ownerId: userId });
  const initialSlug = portfolio?.slug || (await resolveUniqueSlug(username, userId));

  if (!portfolio) {
    portfolio = await Portfolio.create({
      ownerId: userId,
      slug: initialSlug,
      status: 'GENERATING',
      failureReason: null,
      profile: {
        name: username,
        username,
        avatarUrl: 'https://github.com/identicons/app.png',
        followers: 0,
        publicRepos: 0,
        githubUrl: `https://github.com/${username}`,
      },
      headline: { value: '', isEdited: false },
      bio: { value: '', isEdited: false },
      projects: [],
      languages: [],
      sections: [],
      templateId: 'minimal',
      theme: { accent: '#4F46E5', mode: 'dark', fontPair: 'inter-jetbrains' },
    });
  } else {
    portfolio.status = 'GENERATING';
    portfolio.failureReason = null;
    await portfolio.save();
  }

  try {
    const result = await executePipeline({
      username,
      token,
      force,
      persistSnapshot: true,
      emit,
      generationDoc,
    });

    const finalSlug =
      portfolio.slug && portfolio.status !== 'DRAFT'
        ? portfolio.slug
        : await resolveUniqueSlug(result.portfolioData.slug || username, userId);

    portfolio.slug = finalSlug;
    portfolio.status = 'READY';
    portfolio.failureReason = null;
    portfolio.profile = result.portfolioData.profile;
    portfolio.headline = result.portfolioData.headline;
    portfolio.bio = result.portfolioData.bio;
    portfolio.projects = result.portfolioData.projects;
    portfolio.languages = result.portfolioData.languages;
    portfolio.contributions = result.portfolioData.contributions;
    portfolio.sections = result.portfolioData.sections || [];
    portfolio.templateId = result.portfolioData.templateId || portfolio.templateId || 'minimal';
    portfolio.theme = result.portfolioData.theme || portfolio.theme;
    portfolio.snapshotId = result.snapshotId || portfolio.snapshotId;
    portfolio.lastSyncedAt = new Date(result.snapshot.fetchedAt);

    await portfolio.save();

    generationDoc.status = 'READY';
    generationDoc.steps = result.steps;
    generationDoc.githubCalls = result.tracker.githubCalls;
    generationDoc.cacheHits = result.tracker.cacheHits;
    generationDoc.aiTokens = result.aiTokens;
    generationDoc.portfolioId = portfolio._id;
    generationDoc.finishedAt = new Date();
    await generationDoc.save();

    emit('complete', {
      portfolioId: String(portfolio._id),
      featured: result.featuredCount,
      githubCalls: result.tracker.githubCalls,
      cacheHits: result.tracker.cacheHits,
    });

    return String(portfolio._id);
  } catch (err) {
    const code = err?.code || 'GENERATION_FAILED';
    const message = err?.message || 'Portfolio generation failed.';

    portfolio.status = 'FAILED';
    portfolio.failureReason = message;
    await portfolio.save().catch((saveErr) => {
      console.warn('[generation.service] Failed to persist FAILED portfolio status:', saveErr.message);
    });

    generationDoc.status = 'FAILED';
    generationDoc.error = { code, message };
    generationDoc.finishedAt = new Date();
    await generationDoc.save().catch((saveErr) => {
      console.warn('[generation.service] Failed to persist FAILED generation status:', saveErr.message);
    });

    emit('error', { code, message });
    throw err;
  }
}

export async function runPreview(username, { token = null, emit = () => {} } = {}) {
  const result = await executePipeline({
    username,
    token,
    force: false,
    persistSnapshot: false,
    emit,
    generationDoc: null,
  });

  emit('complete', {
    portfolioId: 'preview',
    featured: result.featuredCount,
    githubCalls: result.tracker.githubCalls,
    cacheHits: result.tracker.cacheHits,
  });

  return result.portfolioData;
}
