import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import User from '../models/User.js';
import Portfolio from '../models/Portfolio.js';
import Event from '../models/Event.js';
import Generation from '../models/Generation.js';
import ApiQuota from '../models/ApiQuota.js';
import Template from '../models/Template.js';

function parseSort(sortStr, allowedFields, fallback = { createdAt: -1 }) {
  if (!sortStr) return fallback;
  const desc = sortStr.startsWith('-');
  const field = desc ? sortStr.slice(1) : sortStr;
  if (!allowedFields.includes(field)) return fallback;
  return { [field]: desc ? -1 : 1 };
}

export const getAdminStats = asyncHandler(async (_req, res) => {
  const [
    totalUsers,
    activeUsers,
    totalPortfolios,
    publishedPortfolios,
    takenDownPortfolios,
    totalGenerations,
    failedGenerations,
    totalViews,
    totalResumeDownloads,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ isActive: true }),
    Portfolio.countDocuments(),
    Portfolio.countDocuments({ status: 'PUBLISHED' }),
    Portfolio.countDocuments({ status: 'TAKEN_DOWN' }),
    Generation.countDocuments(),
    Generation.countDocuments({ status: 'FAILED' }),
    Event.countDocuments({ type: 'VIEW' }),
    Event.countDocuments({ type: 'RESUME_DOWNLOAD' }),
  ]);

  return res.json({
    success: true,
    data: {
      totalUsers,
      activeUsers,
      totalPortfolios,
      publishedPortfolios,
      takenDownPortfolios,
      totalGenerations,
      failedGenerations,
      totalViews,
      totalResumeDownloads,
    },
  });
});

export const getAdminQuota = asyncHandler(async (_req, res) => {
  const samples = await ApiQuota.find().sort({ sampledAt: -1 }).limit(100).lean();
  const ordered = samples.reverse();

  return res.json({
    success: true,
    data: {
      latest: ordered[ordered.length - 1] || null,
      items: ordered,
    },
  });
});

export const listAdminGenerations = asyncHandler(async (req, res) => {
  const { page, limit, sort, search } = req.query;
  const filter = {};
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ username: regex }, { status: regex }];
  }

  const sortObj = parseSort(sort, ['startedAt', 'finishedAt', 'status', 'githubCalls'], {
    startedAt: -1,
  });

  const [items, total] = await Promise.all([
    Generation.find(filter)
      .sort(sortObj)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Generation.countDocuments(filter),
  ]);

  return res.json({
    success: true,
    data: {
      items,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const listAdminUsers = asyncHandler(async (req, res) => {
  const { page, limit, sort, search } = req.query;
  const filter = {};
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ email: regex }, { githubUsername: regex }];
  }

  const sortObj = parseSort(sort, ['createdAt', 'email', 'role'], { createdAt: -1 });

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('-passwordHash -githubToken')
      .sort(sortObj)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  const userIds = users.map((u) => u._id);
  const portfolios = await Portfolio.find({ ownerId: { $in: userIds } })
    .select('_id ownerId slug status takedown')
    .lean();
  const portfolioByOwner = new Map(portfolios.map((p) => [p.ownerId.toString(), p]));

  const items = users.map((u) => {
    const p = portfolioByOwner.get(u._id.toString());
    return {
      ...u,
      id: u._id.toString(),
      portfolio: p
        ? {
            id: p._id.toString(),
            slug: p.slug,
            status: p.status,
            takedownReason: p.takedown?.reason || null,
          }
        : null,
    };
  });

  return res.json({
    success: true,
    data: {
      items,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const moderatePortfolio = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { action, reason } = req.body;

  const portfolio = await Portfolio.findById(id);
  if (!portfolio) {
    throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found');
  }

  if (action === 'TAKEDOWN') {
    if (!reason || reason.trim().length < 3) {
      throw new ApiError(400, 'TAKEDOWN_REASON_REQUIRED', 'A takedown reason is required');
    }
    portfolio.status = 'TAKEN_DOWN';
    portfolio.takedown = {
      reason: reason.trim(),
      at: new Date(),
      by: req.user.id,
    };
  } else if (action === 'RESTORE') {
    if (portfolio.status !== 'TAKEN_DOWN') {
      throw new ApiError(400, 'INVALID_STATUS_TRANSITION', 'Portfolio is not currently taken down');
    }
    portfolio.status = 'READY';
    portfolio.takedown = {
      reason: null,
      at: null,
      by: null,
    };
  }

  await portfolio.save();

  return res.json({
    success: true,
    data: portfolio,
    message: action === 'TAKEDOWN' ? 'Portfolio taken down' : 'Portfolio restored to READY',
  });
});

export const listAdminTemplates = asyncHandler(async (_req, res) => {
  const templates = await Template.find().sort({ id: 1 }).lean();
  return res.json({ success: true, data: templates });
});

export const updateAdminTemplate = asyncHandler(async (req, res) => {
  const template = await Template.findOne({ id: req.params.id });
  if (!template) {
    throw new ApiError(404, 'TEMPLATE_NOT_FOUND', 'Template not found');
  }

  const updates = req.body;
  for (const field of ['name', 'description', 'previewImage', 'isActive']) {
    if (updates[field] !== undefined) template[field] = updates[field];
  }
  if (updates.defaultTheme) {
    template.defaultTheme = {
      ...(template.defaultTheme?.toObject
        ? template.defaultTheme.toObject()
        : template.defaultTheme || {}),
      ...updates.defaultTheme,
    };
  }

  await template.save();
  return res.json({ success: true, data: template });
});
