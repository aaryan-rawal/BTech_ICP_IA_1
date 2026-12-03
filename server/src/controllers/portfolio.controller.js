import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import Portfolio from '../models/Portfolio.js';
import { slugPattern } from '../validators/portfolio.validator.js';

function normalizeEditable(incoming, current) {
  if (typeof incoming === 'string') {
    const changed = incoming !== (current?.value ?? '');
    return {
      value: incoming,
      isEdited: changed ? true : Boolean(current?.isEdited),
    };
  }
  const changed = incoming.value !== (current?.value ?? '');
  return {
    value: incoming.value,
    isEdited: changed ? true : Boolean(incoming.isEdited ?? current?.isEdited),
  };
}

async function buildSlugSuggestions(baseSlug) {
  const cleanBase = baseSlug.replace(/[^a-z0-9-]/g, '').slice(0, 22) || 'dev';
  const suffixes = ['-dev', '-gh', '-io', '-1', '-2', '-3', '-4', '-5'];
  const candidates = suffixes
    .map((suffix) => `${cleanBase}${suffix}`.slice(0, 30))
    .filter((s) => slugPattern.test(s));

  const takenDocs = await Portfolio.find({ slug: { $in: candidates } }).select('slug').lean();
  const takenSet = new Set(takenDocs.map((d) => d.slug));
  const available = candidates.filter((s) => !takenSet.has(s));

  while (available.length < 3) {
    const randomSuffix = `-${Math.floor(100 + Math.random() * 899)}`;
    const fallback = `${cleanBase.slice(0, 26)}${randomSuffix}`;
    if (!takenSet.has(fallback) && !available.includes(fallback)) {
      available.push(fallback);
    }
  }
  return available.slice(0, 3);
}

export const getMyPortfolio = asyncHandler(async (req, res) => {
  const portfolio = await Portfolio.findOne({ ownerId: req.user.id });
  if (!portfolio) {
    throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'You do not have a generated portfolio yet');
  }
  return res.json({
    success: true,
    data: portfolio,
  });
});

export const updateMyPortfolio = asyncHandler(async (req, res) => {
  const portfolio = req.params.id
    ? await Portfolio.findById(req.params.id)
    : await Portfolio.findOne({ ownerId: req.user.id });
  if (!portfolio) {
    throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found');
  }

  // Explicit server-side resource ownership verification
  if (portfolio.ownerId.toString() !== req.user.id) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not own this portfolio');
  }

  const updates = req.body;

  if (updates.slug && updates.slug !== portfolio.slug) {
    const conflict = await Portfolio.findOne({
      slug: updates.slug,
      _id: { $ne: portfolio._id },
    }).select('_id');
    if (conflict) {
      const suggestions = await buildSlugSuggestions(updates.slug);
      throw new ApiError(409, 'SLUG_TAKEN', 'That portfolio URL slug is already taken', {
        suggestions,
      });
    }
    portfolio.slug = updates.slug;
  }

  if (updates.profile) {
    portfolio.profile = {
      ...(portfolio.profile || {}),
      ...updates.profile,
    };
    portfolio.markModified('profile');
  }

  if (updates.headline !== undefined) {
    portfolio.headline = normalizeEditable(updates.headline, portfolio.headline);
  }

  if (updates.bio !== undefined) {
    portfolio.bio = normalizeEditable(updates.bio, portfolio.bio);
  }

  if (updates.projects !== undefined) {
    const existingByRepoId = new Map();
    const existingByTitle = new Map();
    for (const p of portfolio.projects || []) {
      if (p.repoId !== null && p.repoId !== undefined) {
        existingByRepoId.set(p.repoId, p);
      } else {
        existingByTitle.set(p.title, p);
      }
    }

    portfolio.projects = updates.projects.map((proj, idx) => {
      const prev =
        proj.repoId !== null && proj.repoId !== undefined
          ? existingByRepoId.get(proj.repoId)
          : existingByTitle.get(proj.title);
      return {
        ...proj,
        order: proj.order ?? idx,
        description: normalizeEditable(proj.description, prev?.description),
      };
    });
  }

  if (updates.sections !== undefined) {
    portfolio.sections = updates.sections;
  }

  if (updates.templateId !== undefined) {
    portfolio.templateId = updates.templateId;
  }

  if (updates.theme !== undefined) {
    portfolio.theme = {
      accent: updates.theme.accent ?? portfolio.theme?.accent ?? '#4F46E5',
      mode: updates.theme.mode ?? portfolio.theme?.mode ?? 'dark',
      fontPair: updates.theme.fontPair ?? portfolio.theme?.fontPair ?? 'inter-jetbrains',
    };
  }

  await portfolio.save();

  return res.json({
    success: true,
    data: portfolio,
  });
});

export const publishMyPortfolio = asyncHandler(async (req, res) => {
  const portfolio = await Portfolio.findOne({ ownerId: req.user.id });
  if (!portfolio) {
    throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found');
  }

  if (portfolio.ownerId.toString() !== req.user.id) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not own this portfolio');
  }

  if (portfolio.status === 'TAKEN_DOWN') {
    throw new ApiError(
      403,
      'PORTFOLIO_TAKEN_DOWN',
      'This portfolio was taken down by an administrator and cannot be republished',
    );
  }

  if (portfolio.status !== 'READY') {
    throw new ApiError(
      400,
      'INVALID_STATUS_TRANSITION',
      `Cannot publish portfolio from status ${portfolio.status}. Portfolio must be READY.`,
    );
  }

  const targetSlug = (req.body?.slug || portfolio.slug || '').toLowerCase().trim();
  if (!slugPattern.test(targetSlug)) {
    throw new ApiError(
      400,
      'INVALID_SLUG',
      'Slug must be 3-30 lowercase letters, numbers, or hyphens',
    );
  }

  const conflict = await Portfolio.findOne({
    slug: targetSlug,
    _id: { $ne: portfolio._id },
  }).select('_id');

  if (conflict) {
    const suggestions = await buildSlugSuggestions(targetSlug);
    throw new ApiError(409, 'SLUG_TAKEN', 'This portfolio slug is already in use', {
      suggestions,
    });
  }

  portfolio.slug = targetSlug;
  portfolio.status = 'PUBLISHED';
  await portfolio.save();

  return res.json({
    success: true,
    data: portfolio,
    message: 'Portfolio published successfully',
  });
});

export const unpublishMyPortfolio = asyncHandler(async (req, res) => {
  const portfolio = await Portfolio.findOne({ ownerId: req.user.id });
  if (!portfolio) {
    throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found');
  }

  if (portfolio.ownerId.toString() !== req.user.id) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not own this portfolio');
  }

  if (portfolio.status === 'TAKEN_DOWN') {
    throw new ApiError(403, 'PORTFOLIO_TAKEN_DOWN', 'Portfolio is taken down');
  }

  if (portfolio.status !== 'PUBLISHED') {
    throw new ApiError(
      400,
      'INVALID_STATUS_TRANSITION',
      'Only published portfolios can be unpublished',
    );
  }

  portfolio.status = 'READY';
  await portfolio.save();

  return res.json({
    success: true,
    data: portfolio,
    message: 'Portfolio unpublished',
  });
});
