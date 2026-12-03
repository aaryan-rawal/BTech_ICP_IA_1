import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import Generation from '../models/Generation.js';
import { runGeneration } from '../services/generation.service.js';
import { createEmitter, hasChannel, subscribeSse } from '../utils/sse.js';
import { acquireLock, releaseLock } from '../utils/jobLock.js';

const STALE_GENERATION_MS = 10 * 60 * 1000;

export const startGeneration = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { username, force } = req.body;

  const acquired = acquireLock('generation', userId, { username });
  if (!acquired) {
    throw new ApiError(
      409,
      'GENERATION_IN_PROGRESS',
      'A portfolio generation job is already running for your account.'
    );
  }

  try {
    const activeInDb = await Generation.findOne({
      userId,
      status: 'GENERATING',
      startedAt: { $gt: new Date(Date.now() - STALE_GENERATION_MS) },
    })
      .select('_id')
      .lean();

    if (activeInDb) {
      releaseLock('generation', userId);
      throw new ApiError(
        409,
        'GENERATION_IN_PROGRESS',
        'A portfolio generation job is already running for your account.'
      );
    }

    const job = await Generation.create({
      userId,
      username: username.toLowerCase(),
      status: 'GENERATING',
      steps: [],
      githubCalls: 0,
      cacheHits: 0,
      aiTokens: 0,
      startedAt: new Date(),
    });

    const jobId = String(job._id);
    const emit = createEmitter(jobId);

    setImmediate(() => {
      runGeneration(
        {
          userId,
          username,
          token: req.user.githubAccessToken || null,
          generationId: jobId,
          force: Boolean(force),
        },
        emit
      )
        .catch((err) => {
          console.error(`[generation.controller] Job ${jobId} failed:`, err.message);
        })
        .finally(() => {
          releaseLock('generation', userId);
        });
    });

    return res.status(201).json({
      success: true,
      data: { jobId },
      message: 'Portfolio generation started.',
    });
  } catch (err) {
    releaseLock('generation', userId);
    throw err;
  }
});

export const streamGeneration = asyncHandler(async (req, res) => {
  const { jobId } = req.params;
  const job = await Generation.findById(jobId).lean();

  if (!job) {
    throw new ApiError(404, 'GENERATION_NOT_FOUND', 'Generation job not found.');
  }

  if (String(job.userId) !== String(req.user.id)) {
    throw new ApiError(403, 'FORBIDDEN', 'You are not allowed to access this generation stream.');
  }

  if (hasChannel(jobId) || job.status === 'GENERATING') {
    subscribeSse(jobId, req, res);
    return;
  }

  // Fallback replay from DB if the in-memory SSE channel was already evicted
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  let seq = 1;
  for (const step of job.steps || []) {
    res.write(
      `id: ${seq}\nevent: step\ndata: ${JSON.stringify({
        step: step.step,
        status: step.status,
        ms: step.ms || 0,
      })}\n\n`
    );
    seq += 1;
  }

  if (job.status === 'READY') {
    res.write(
      `id: ${seq}\nevent: complete\ndata: ${JSON.stringify({
        portfolioId: job.portfolioId ? String(job.portfolioId) : '',
        featured: 6,
        githubCalls: job.githubCalls || 0,
        cacheHits: job.cacheHits || 0,
      })}\n\n`
    );
  } else {
    res.write(
      `id: ${seq}\nevent: error\ndata: ${JSON.stringify({
        code: job.error?.code || 'GENERATION_FAILED',
        message: job.error?.message || 'Generation job failed.',
      })}\n\n`
    );
  }

  res.end();
});
