import crypto from 'node:crypto';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import Portfolio from '../models/Portfolio.js';
import Event from '../models/Event.js';

function computeVisitorHash(req) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const ua = req.get('user-agent') || 'unknown';
  const day = new Date().toISOString().slice(0, 10);
  // One-way SHA-256 hash per day; raw IPs are never stored
  return crypto.createHash('sha256').update(`${ip}|${ua}|${day}`).digest('hex');
}

function getStartOfUtcDay() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

async function recordDeduplicatedView(portfolioId, req, referrerOverride) {
  try {
    const visitorHash = computeVisitorHash(req);
    const startOfDay = getStartOfUtcDay();
    const existing = await Event.findOne({
      portfolioId,
      type: 'VIEW',
      visitorHash,
      at: { $gte: startOfDay },
    }).select('_id');

    if (!existing) {
      const rawRef = referrerOverride ?? req.get('referer') ?? null;
      await Event.create({
        portfolioId,
        type: 'VIEW',
        referrer: rawRef ? String(rawRef).slice(0, 500) : null,
        visitorHash,
      });
    }
  } catch (err) {
    console.warn('[PublicViewEventWarning]', err?.message || err);
  }
}

export const getPublicPortfolio = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '')
    .toLowerCase()
    .trim();

  const portfolio = await Portfolio.findOne({ slug }).lean();
  if (!portfolio || portfolio.status !== 'PUBLISHED') {
    throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found');
  }

  await recordDeduplicatedView(portfolio._id, req, null);

  return res.json({
    success: true,
    data: {
      slug: portfolio.slug,
      status: portfolio.status,
      profile: portfolio.profile,
      headline: portfolio.headline,
      bio: portfolio.bio,
      projects: portfolio.projects,
      languages: portfolio.languages,
      contributions: portfolio.contributions,
      sections: portfolio.sections,
      templateId: portfolio.templateId,
      theme: portfolio.theme,
      lastSyncedAt: portfolio.lastSyncedAt,
    },
  });
});

export const trackPublicEvent = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '')
    .toLowerCase()
    .trim();

  const portfolio = await Portfolio.findOne({ slug, status: 'PUBLISHED' }).select('_id').lean();
  if (!portfolio) {
    throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found');
  }

  const { type, projectId, referrer } = req.body;
  const visitorHash = computeVisitorHash(req);

  if (type === 'VIEW') {
    await recordDeduplicatedView(portfolio._id, req, referrer);
  } else {
    await Event.create({
      portfolioId: portfolio._id,
      type,
      projectId: projectId ?? null,
      referrer: referrer ? String(referrer).slice(0, 500) : null,
      visitorHash,
    });
  }

  return res.status(201).json({
    success: true,
    data: { recorded: true },
  });
});
