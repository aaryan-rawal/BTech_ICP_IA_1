import { isExcludedRepo, scoreRepos } from './score.service.js';

const DEFAULT_THEME = Object.freeze({
  accent: '#4F46E5',
  mode: 'dark',
  fontPair: 'inter-jetbrains',
});

export function buildLanguageBreakdown(languagesMap = {}) {
  const entries = Object.entries(languagesMap || {})
    .map(([name, bytes]) => [name, Number(bytes) || 0])
    .filter(([, bytes]) => bytes > 0)
    .sort((a, b) => b[1] - a[1]);

  const totalBytes = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
  if (totalBytes <= 0) return [];

  const topSix = entries.slice(0, 6).map(([name, bytes]) => ({
    name,
    bytes,
    percent: Math.round((bytes / totalBytes) * 1000) / 10,
  }));

  if (entries.length > 6) {
    const otherBytes = entries.slice(6).reduce((sum, [, bytes]) => sum + bytes, 0);
    if (otherBytes > 0) {
      topSix.push({
        name: 'Other',
        bytes: otherBytes,
        percent: Math.round((otherBytes / totalBytes) * 1000) / 10,
      });
    }
  }

  return topSix;
}

export function normalizeSlug(username = '') {
  const cleaned = String(username)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'portfolio';
}

export function projectProfile(snapshotProfile = {}, fallbackUsername = '') {
  const username = snapshotProfile.username || fallbackUsername || 'developer';
  const profile = {
    name: snapshotProfile.name || username,
    username,
    avatarUrl: snapshotProfile.avatarUrl || `https://github.com/${username}.png`,
    followers: Number(snapshotProfile.followers) || 0,
    publicRepos: Number(snapshotProfile.publicRepos) || 0,
    githubUrl: snapshotProfile.githubUrl || `https://github.com/${username}`,
  };
  if (snapshotProfile.location) profile.location = snapshotProfile.location;
  if (snapshotProfile.blog) profile.blog = snapshotProfile.blog;
  return profile;
}

function getAiProjectEntry(projectDescriptions, repoId) {
  if (!projectDescriptions) return undefined;
  if (typeof projectDescriptions.get === 'function') {
    return projectDescriptions.get(repoId);
  }
  return projectDescriptions[repoId];
}

function defaultProjectTags(repo) {
  if (Array.isArray(repo.topics) && repo.topics.length > 0) {
    return repo.topics.slice(0, 5).map((t) => String(t).toLowerCase());
  }
  if (repo.language) {
    return [String(repo.language).toLowerCase()];
  }
  return ['software'];
}

/**
 * Builds a complete PortfolioData object from a SnapshotData and AI generation results.
 */
export function buildPortfolio(snapshot, aiResults = {}) {
  const profile = projectProfile(snapshot?.profile, snapshot?.githubUsername);
  const slug = normalizeSlug(profile.username);

  const rawScored = Array.isArray(aiResults.scoredRepos)
    ? aiResults.scoredRepos.filter((r) => !isExcludedRepo(r))
    : scoreRepos(snapshot?.repos || []);

  const projectDescriptions = aiResults.projectDescriptions;

  const projects = rawScored.map((repo, index) => {
    const isFeatured = index < 6;
    const aiEntry = getAiProjectEntry(projectDescriptions, repo.id);
    const fallbackDesc =
      repo.description || `A ${repo.language || 'software'} project: ${repo.name}`;

    const project = {
      repoId: repo.id,
      title: repo.name,
      description: {
        value: String(aiEntry?.description || fallbackDesc).slice(0, 220),
        isEdited: false,
      },
      tags:
        Array.isArray(aiEntry?.tags) && aiEntry.tags.length > 0
          ? aiEntry.tags.slice(0, 5)
          : defaultProjectTags(repo),
      repoUrl: `${profile.githubUrl}/${repo.name}`,
      stars: Number(repo.stars) || 0,
      featured: isFeatured,
      visible: isFeatured,
      order: index,
      score: Number(repo.score) || 0,
      missing: false,
      lowConfidence: Boolean(aiEntry?.lowConfidence),
    };

    if (repo.homepage) project.liveUrl = repo.homepage;
    if (repo.language) project.language = repo.language;

    return project;
  });

  const bioResult = aiResults.bioResult || {};
  const headlineValue =
    bioResult.headline || `${profile.name} — Software Engineer`;
  const bioValue =
    bioResult.bio ||
    snapshot?.profile?.bio ||
    `${profile.name} builds open-source projects on GitHub.`;

  const portfolio = {
    slug,
    status: 'READY',
    profile,
    headline: { value: String(headlineValue).slice(0, 180), isEdited: false },
    bio: { value: String(bioValue).slice(0, 1000), isEdited: false },
    projects,
    languages: buildLanguageBreakdown(snapshot?.languages || {}),
    sections: [],
    templateId: 'minimal',
    theme: { ...DEFAULT_THEME },
    lastSyncedAt: snapshot?.fetchedAt || new Date().toISOString(),
  };

  if (snapshot?.contributions) {
    portfolio.contributions = snapshot.contributions;
  }

  return portfolio;
}
