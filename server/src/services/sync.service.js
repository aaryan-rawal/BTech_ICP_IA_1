import Portfolio from '../models/Portfolio.js';
import Snapshot from '../models/Snapshot.js';
import ApiError from '../utils/ApiError.js';
import { createJobTracker, getOrCreateSnapshot } from './github.service.js';
import { prescore } from './score.service.js';
import { mergeSync } from './merge.service.js';

const CANDIDATE_FETCH_LIMIT = 12;

function selectTopCandidates(repos) {
  return repos
    .filter((repo) => !repo.isFork && !repo.archived && repo.size > 0)
    .sort((a, b) => prescore(b) - prescore(a))
    .slice(0, CANDIDATE_FETCH_LIMIT);
}

function repoSignatureChanged(prevRepo, nextRepo) {
  if (!prevRepo || !nextRepo) return false;
  return (
    prevRepo.description !== nextRepo.description ||
    prevRepo.stars !== nextRepo.stars ||
    prevRepo.homepage !== nextRepo.homepage ||
    prevRepo.language !== nextRepo.language ||
    prevRepo.pushedAt !== nextRepo.pushedAt ||
    prevRepo.readmeExcerpt !== nextRepo.readmeExcerpt
  );
}

export async function runSync(userId, emit = () => {}, { token = null } = {}) {
  const portfolio = await Portfolio.findOne({ ownerId: userId });
  if (!portfolio) {
    throw new ApiError(
      404,
      'PORTFOLIO_NOT_FOUND',
      'Portfolio not found. Generate a portfolio before syncing.'
    );
  }

  const githubUsername = portfolio.profile?.username;
  if (!githubUsername) {
    throw new ApiError(400, 'INVALID_PORTFOLIO', 'Portfolio does not have a linked GitHub username.');
  }

  const previousSnapshot = portfolio.snapshotId
    ? await Snapshot.findById(portfolio.snapshotId).lean()
    : await Snapshot.findOne({ githubUsername: githubUsername.toLowerCase() }).lean();

  const previousSnapshotReposById = new Map((previousSnapshot?.repos || []).map((r) => [r.id, r]));
  const existingProjects = Array.isArray(portfolio.projects) ? portfolio.projects : [];
  const existingRepoIds = new Set(
    existingProjects.filter((p) => p.repoId !== null).map((p) => p.repoId)
  );
  const previouslyMissingIds = new Set(
    existingProjects.filter((p) => p.repoId !== null && p.missing).map((p) => p.repoId)
  );

  const tracker = createJobTracker({
    token,
    forceRefresh: true,
  });

  const { snapshot: newSnapshot, snapshotId } = await getOrCreateSnapshot(githubUsername, {
    force: true,
    token,
    tracker,
    persist: true,
    selectCandidates: selectTopCandidates,
    onStep: (step, payload) => emit('step', { step, ...payload }),
  });

  const portfolioObject = portfolio.toObject();
  const merged = mergeSync(portfolioObject, newSnapshot);

  const newSnapshotReposById = new Map((newSnapshot.repos || []).map((r) => [r.id, r]));
  let added = 0;
  let updated = 0;
  let missing = 0;

  for (const project of merged.projects || []) {
    if (project.repoId === null) continue;

    if (!existingRepoIds.has(project.repoId)) {
      added += 1;
      continue;
    }

    if (project.missing) {
      if (!previouslyMissingIds.has(project.repoId)) {
        missing += 1;
      }
      continue;
    }

    const prevSnapRepo = previousSnapshotReposById.get(project.repoId);
    const nextSnapRepo = newSnapshotReposById.get(project.repoId);
    if (prevSnapRepo && nextSnapRepo) {
      if (repoSignatureChanged(prevSnapRepo, nextSnapRepo)) {
        updated += 1;
      }
    } else {
      const prevProj = existingProjects.find((p) => p.repoId === project.repoId);
      if (
        prevProj &&
        nextSnapRepo &&
        (prevProj.stars !== nextSnapRepo.stars ||
          prevProj.liveUrl !== (nextSnapRepo.homepage || undefined) ||
          prevProj.language !== (nextSnapRepo.language || undefined))
      ) {
        updated += 1;
      }
    }
  }

  portfolio.profile = merged.profile;
  portfolio.headline = merged.headline;
  portfolio.bio = merged.bio;
  portfolio.projects = merged.projects;
  portfolio.languages = merged.languages;
  portfolio.contributions = merged.contributions;
  portfolio.sections = merged.sections;
  portfolio.templateId = merged.templateId;
  portfolio.theme = merged.theme;
  if (snapshotId) {
    portfolio.snapshotId = snapshotId;
  }
  portfolio.lastSyncedAt = new Date(newSnapshot.fetchedAt || Date.now());

  await portfolio.save();

  const summary = { added, updated, missing };
  emit('complete', summary);
  return summary;
}
