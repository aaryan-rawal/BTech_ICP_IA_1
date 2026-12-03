import { buildLanguageBreakdown, projectProfile } from './portfolio.builder.js';
import { scoreRepos } from './score.service.js';

function cloneEditable(editable, fallbackValue = '') {
  if (!editable || typeof editable !== 'object') {
    return { value: fallbackValue, isEdited: false };
  }
  return {
    value: editable.value ?? fallbackValue,
    isEdited: Boolean(editable.isEdited),
  };
}

function buildFallbackProjectDescription(repo) {
  const raw = repo.description || `A ${repo.language || 'software'} project: ${repo.name}`;
  return String(raw).slice(0, 220);
}

/**
 * Merges a refreshed GitHub SnapshotData into an existing PortfolioData
 * while preserving all user manual edits (isEdited: true), custom projects,
 * ordering, visibility, template, theme, and custom sections.
 */
export function mergeSync(portfolio, newSnapshot) {
  const updatedProfile = projectProfile(
    newSnapshot?.profile,
    newSnapshot?.githubUsername || portfolio?.profile?.username
  );

  // Editable headline & bio: keep user value if isEdited === true
  const headline = portfolio?.headline?.isEdited
    ? cloneEditable(portfolio.headline)
    : cloneEditable(portfolio?.headline, `${updatedProfile.name} — Software Engineer`);

  const bio = portfolio?.bio?.isEdited
    ? cloneEditable(portfolio.bio)
    : {
        value:
          newSnapshot?.profile?.bio && String(newSnapshot.profile.bio).trim()
            ? String(newSnapshot.profile.bio).trim().slice(0, 1000)
            : portfolio?.bio?.value || `${updatedProfile.name} builds open-source software.`,
        isEdited: false,
      };

  const scoredRepos = scoreRepos(newSnapshot?.repos || []);
  const scoredById = new Map(scoredRepos.map((repo) => [repo.id, repo]));
  const allNewReposById = new Map((newSnapshot?.repos || []).map((repo) => [repo.id, repo]));
  const top6Ids = new Set(scoredRepos.slice(0, 6).map((repo) => repo.id));

  const seenRepoIds = new Set();
  const existingProjects = Array.isArray(portfolio?.projects) ? portfolio.projects : [];

  let maxOrder = -1;
  for (const proj of existingProjects) {
    if (typeof proj.order === 'number' && proj.order > maxOrder) {
      maxOrder = proj.order;
    }
  }

  // Pass 1: Update existing projects without touching custom projects, order, or visibility
  const mergedExisting = existingProjects.map((project) => {
    if (project.repoId === null || project.repoId === undefined) {
      // Custom project created by the user — never touch
      return { ...project, description: cloneEditable(project.description) };
    }

    seenRepoIds.add(project.repoId);
    const freshRaw = allNewReposById.get(project.repoId);
    const freshScored = scoredById.get(project.repoId);

    if (!freshRaw) {
      // Repo removed or inaccessible in the new snapshot — retain and flag missing
      return {
        ...project,
        description: cloneEditable(project.description),
        missing: true,
      };
    }

    const nextDescription = project.description?.isEdited
      ? cloneEditable(project.description)
      : {
          value: freshRaw.description
            ? String(freshRaw.description).slice(0, 220)
            : project.description?.value || buildFallbackProjectDescription(freshRaw),
          isEdited: false,
        };

    const updated = {
      ...project,
      title: freshRaw.name || project.title,
      description: nextDescription,
      tags:
        Array.isArray(project.tags) && project.tags.length > 0
          ? [...project.tags]
          : Array.isArray(freshRaw.topics) && freshRaw.topics.length > 0
            ? freshRaw.topics.slice(0, 5)
            : freshRaw.language
              ? [String(freshRaw.language).toLowerCase()]
              : ['software'],
      repoUrl: `${updatedProfile.githubUrl}/${freshRaw.name}`,
      stars: Number(freshRaw.stars) || 0,
      score: freshScored ? freshScored.score : project.score,
      missing: false,
    };

    if (freshRaw.homepage) {
      updated.liveUrl = freshRaw.homepage;
    }
    if (freshRaw.language) {
      updated.language = freshRaw.language;
    }

    return updated;
  });

  // Pass 2: Append newly discovered repos at the bottom
  let nextOrder = maxOrder + 1;
  const appendedProjects = [];

  for (const repo of scoredRepos) {
    if (seenRepoIds.has(repo.id)) continue;

    const isTopSix = top6Ids.has(repo.id);
    const newProj = {
      repoId: repo.id,
      title: repo.name,
      description: {
        value: buildFallbackProjectDescription(repo),
        isEdited: false,
      },
      tags:
        Array.isArray(repo.topics) && repo.topics.length > 0
          ? repo.topics.slice(0, 5).map((t) => String(t).toLowerCase())
          : repo.language
            ? [String(repo.language).toLowerCase()]
            : ['software'],
      repoUrl: `${updatedProfile.githubUrl}/${repo.name}`,
      stars: Number(repo.stars) || 0,
      featured: isTopSix,
      visible: isTopSix,
      order: nextOrder,
      score: repo.score,
      missing: false,
      lowConfidence: !repo.readmeExcerpt,
    };

    if (repo.homepage) newProj.liveUrl = repo.homepage;
    if (repo.language) newProj.language = repo.language;

    appendedProjects.push(newProj);
    nextOrder += 1;
  }

  const combinedProjects = [...mergedExisting, ...appendedProjects].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0)
  );

  const result = {
    ...portfolio,
    profile: updatedProfile,
    headline,
    bio,
    projects: combinedProjects,
    languages:
      newSnapshot?.languages && Object.keys(newSnapshot.languages).length > 0
        ? buildLanguageBreakdown(newSnapshot.languages)
        : portfolio?.languages || [],
    lastSyncedAt: newSnapshot?.fetchedAt || new Date().toISOString(),
  };

  if (newSnapshot?.contributions) {
    result.contributions = newSnapshot.contributions;
  }

  return result;
}
