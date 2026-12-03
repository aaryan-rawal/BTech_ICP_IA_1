import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import { runSync } from '../services/sync.service.js';
import { acquireLock, releaseLock } from '../utils/jobLock.js';

const SYNC_COOLDOWN_MS = 10 * 60 * 1000;
const lastSyncByUser = new Map();

export const syncPortfolio = asyncHandler(async (req, res) => {
  const userId = String(req.user.id);

  const acquired = acquireLock('sync', userId);
  if (!acquired) {
    throw new ApiError(
      409,
      'SYNC_IN_PROGRESS',
      'A portfolio sync is already in progress for your account.'
    );
  }

  try {
    const lastSyncAt = lastSyncByUser.get(userId);
    if (lastSyncAt) {
      const elapsed = Date.now() - lastSyncAt;
      if (elapsed < SYNC_COOLDOWN_MS) {
        const minutesRemaining = Math.max(1, Math.ceil((SYNC_COOLDOWN_MS - elapsed) / 60000));
        throw new ApiError(
          429,
          'SYNC_RATE_LIMITED',
          `Portfolio can only be synced once every 10 minutes. Try again in ${minutesRemaining} minute${
            minutesRemaining === 1 ? '' : 's'
          }.`,
          { minutesRemaining }
        );
      }
    }

    const summary = await runSync(userId, () => {}, {
      token: req.user.githubAccessToken || null,
    });

    lastSyncByUser.set(userId, Date.now());

    return res.status(200).json({
      success: true,
      data: summary,
      message: 'Portfolio synced with GitHub.',
    });
  } finally {
    releaseLock('sync', userId);
  }
});
