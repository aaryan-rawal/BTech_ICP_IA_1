import asyncHandler from '../utils/asyncHandler.js';
import { runPreview } from '../services/generation.service.js';

export const previewPortfolio = asyncHandler(async (req, res) => {
  const { username } = req.body;
  const portfolioData = await runPreview(username, {});

  return res.status(200).json({
    success: true,
    data: portfolioData,
  });
});
