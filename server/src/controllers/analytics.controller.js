import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import Portfolio from '../models/Portfolio.js';
import Event from '../models/Event.js';

export const getMyAnalytics = asyncHandler(async (req, res) => {
  const portfolio = await Portfolio.findOne({ ownerId: req.user.id }).lean();
  if (!portfolio) {
    throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Portfolio not found');
  }

  const days = req.query.days ?? 30;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [dailyRows, projectRows, referrerRows, totalsRows] = await Promise.all([
    Event.aggregate([
      { $match: { portfolioId: portfolio._id, at: { $gte: since } } },
      {
        $group: {
          _id: {
            day: { $dateToString: { format: '%Y-%m-%d', date: '$at' } },
            type: '$type',
          },
          count: { $sum: 1 },
        },
      },
    ]),
    Event.aggregate([
      {
        $match: {
          portfolioId: portfolio._id,
          type: 'PROJECT_CLICK',
          projectId: { $ne: null },
          at: { $gte: since },
        },
      },
      { $group: { _id: '$projectId', clicks: { $sum: 1 } } },
      { $sort: { clicks: -1 } },
      { $limit: 10 },
    ]),
    Event.aggregate([
      {
        $match: {
          portfolioId: portfolio._id,
          referrer: { $nin: [null, ''] },
          at: { $gte: since },
        },
      },
      { $group: { _id: '$referrer', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
    Event.aggregate([
      { $match: { portfolioId: portfolio._id, at: { $gte: since } } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]),
  ]);

  // Pre-fill every date in the window so charts show continuous daily series
  const dayMap = new Map();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    dayMap.set(d, { date: d, views: 0, resumeDownloads: 0, projectClicks: 0 });
  }

  for (const row of dailyRows) {
    const entry = dayMap.get(row._id.day);
    if (!entry) continue;
    if (row._id.type === 'VIEW') entry.views += row.count;
    if (row._id.type === 'RESUME_DOWNLOAD') entry.resumeDownloads += row.count;
    if (row._id.type === 'PROJECT_CLICK') entry.projectClicks += row.count;
  }

  const totals = { VIEW: 0, RESUME_DOWNLOAD: 0, PROJECT_CLICK: 0 };
  for (const row of totalsRows) {
    totals[row._id] = row.count;
  }

  const projectTitleMap = new Map();
  for (const p of portfolio.projects || []) {
    if (p.repoId !== null && p.repoId !== undefined) {
      projectTitleMap.set(String(p.repoId), p.title);
    }
    projectTitleMap.set(p.title, p.title);
  }

  const topProjects = projectRows.map((row) => ({
    projectId: row._id,
    title: projectTitleMap.get(row._id) || row._id,
    clicks: row.clicks,
  }));

  const referrers = referrerRows.map((row) => ({
    referrer: row._id,
    count: row.count,
  }));

  return res.json({
    success: true,
    data: {
      days,
      totals: {
        views: totals.VIEW,
        resumeDownloads: totals.RESUME_DOWNLOAD,
        projectClicks: totals.PROJECT_CLICK,
      },
      viewsByDay: Array.from(dayMap.values()),
      topClickedProject: topProjects[0] || null,
      topProjects,
      referrers,
    },
  });
});
