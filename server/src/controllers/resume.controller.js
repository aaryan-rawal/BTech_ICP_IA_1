import crypto from 'node:crypto';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import Portfolio from '../models/Portfolio.js';
import Event from '../models/Event.js';
import { buildResumePdf } from '../services/pdf.service.js';

function computeVisitorHash(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.ip || 'unknown';
  const userAgent = req.get('user-agent') || 'unknown';
  const day = new Date().toISOString().slice(0, 10);
  return crypto.createHash('sha256').update(`${rawIp}|${userAgent}|${day}`).digest('hex');
}

export const downloadResume = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  if (!slug) {
    throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Published portfolio not found');
  }

  const portfolio = await Portfolio.findOne({ slug, status: 'PUBLISHED' }).lean();
  if (!portfolio) {
    throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Published portfolio not found');
  }

  const visitorHash = computeVisitorHash(req);

  try {
    await Event.create({
      portfolioId: portfolio._id,
      type: 'RESUME_DOWNLOAD',
      referrer: req.get('referer') || undefined,
      visitorHash,
      at: new Date(),
    });
  } catch {
    // Analytics tracking failures must never block resume PDF delivery
  }

  const pdfBuffer = await buildResumePdf(portfolio);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${portfolio.slug}-resume.pdf"`);
  res.setHeader('Content-Length', pdfBuffer.length);
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.status(200).send(pdfBuffer);
});
